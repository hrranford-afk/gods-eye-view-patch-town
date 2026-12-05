/* JETTY BY FITTING, page layer and standalone demo (?game=gift&level=1&jetty=demo). Owner's notes: atlas/pack_5dec/GUIDE.txt "First playable build", "08 · Jetty by fitting", "15 · Grips".
   Drawings followed: atlas/pack_5dec/Drawings/08-Set-out, 08-Plank-contact, 08-Push-home, 08-Spacer-arm, 08-Bolting, 08-Unfinished.
   Loaded only with &jetty=demo (one loader line in islands_look.html). With no flag this file is never fetched and nothing here runs.
   The rules live in the pure model jetty/fit_model.js, which keeps the plank's place in the tested custody ledger (custody/custody.js). This file is the page half:
     THE ROBOT   the low tier's roller, with the tool boom it already has in the cart and road demos (the same two links, the second telescopes). The pack suggests the crab; the roller is used
                 because its boom reaches both ends of a 1.4 m plank from one standing place, and the low tier draws it. The boom's head here is a PLANK CLAW (two pad jaws that slide shut on the
                 two long edges) with a BOLT DRIVER on a quill down its middle. The SPACER BLADE is on a small second arm of its own on the roller's side, so it can stay in the gap
                 while the boom starts both bolts.
     THE STEPS   set out (stakes, string, gauge board), bearers on piles, grip, carry, lower across both bearers, jaws open, push home, blade in and nip, bolt A started, bolt B started,
                 blade out, bolt A tight, bolt B tight, arm folded. Then the second sequence: the stock is empty, the claw comes back with nothing, the bearer ends stay bare.
     STATE FIRST every step is ASKED of the model with numbers measured on the drawn scene that frame (grip offset, pad gaps, support gaps, plank gap, bolt height, blade depth). The model moves
                 custody; the drawing follows: a plank the model says is held is drawn in the claw, one it says rests is drawn where it was set down. A refusal is shown in words and the demo stops.
     SAVE        __jetty.save() writes the model's snapshot to localStorage; &jettyload=1 restores it and the demo goes on with only the steps the model says remain.
   HONEST: the stakes, string, piles, bearers and the first plank are standing when the demo starts (setting out and pile driving are not acted out; the model's first two steps are asked
           with what is measured on that standing scene). The roller does not drive: the stock lies within the boom's reach. One blade at the near end sets the gap (the guide says each end).
           The boom is not checked against the roller's own body. The captive nuts are drawn under the bearers but the thread is not modelled: a bolt is "started" at a height, "tight" when down.
           Battery is passed as full. Nothing here is wired to the real day, the crew or the catalogue. The frame is driven through the page's existing LI_ROAD frame slot (no second hook line). */
(function (root) {
'use strict';
root.LI_JETTY_FIT = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('jetty') !== 'demo') return;
const MD = root.LI_JETTY_FIT_MODEL; if (!MD) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const RATE = clamp(Number(Q0.get('jettyrate') || 1), .25, 8), LOAD = !!Q0.get('jettyload'), KEY = 'li_jetty_fit_demo_v1';
const PAL = { primer: 0xc9c2a4, rust: 0x8a5230, rust2: 0x6e3f24, iron: 0x3d4144, steel: 0x8f979a, yellow: 0xd9a520, cream: 0xd8cfae, blue: 0x5f7f8f, red: 0xb5442e,
  plank: 0xc9a56c, plank2: 0xb8935c, edge: 0x3a2c1c, old: 0xa39274, bearer: 0x6f5639, pile: 0x5a4630, dark: 0x1d1814, paint: 0x2f78b8, knot: 0x4a3018, string: 0xfff6d8, stake: 0xb89a66, gauge: 0xd8c27a };
let T = null, MAT = null, SCENE = null;
const V = { times: {}, ready: false, errs: [], notes: [], t: 0, frames: 0, cap: '', count: '', step: -1, tag: '', done: false, halted: null, refusal: null, did: [], view: '', zoom: 1, loaded: false };
let S = null;                                   /* the model state: { fit, ledger } */
const P_ID = 'plank-knot', PREV = 'plank-prev';
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const H = (x, z) => Math.max(root.__li.H(x, z), -.3);
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/* ---------------- geometry helper (the road demo's way: one mesh per part, colour per face) ---------------- */
function Acc() { this.p = []; this.c = []; }
Acc.prototype.add = function (geo, m, col) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); const pos = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), cen = new T.Vector3(), k = new T.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    let key = col, chip = 0; if (Array.isArray(key)) { chip = key[1]; key = key[0]; }
    const q = hash3(Math.round(cen.dot(n) * 40) + Math.round(n.x * 3) * 7 + Math.round(n.y * 3) * 13 + Math.round(n.z * 3) * 29, Math.round((cen.x * (1 - Math.abs(n.x)) + cen.y * 2.7 * (1 - Math.abs(n.y))) * 9), Math.round(cen.z * (1 - Math.abs(n.z)) * 9));
    if (chip && q < chip) key = q < chip * .45 ? 'rust' : q < chip * .75 ? 'rust2' : 'primer';
    k.setHex(PAL[key] === undefined ? 0xff00ff : PAL[key]).convertSRGBToLinear(); const j = .93 + .12 * hash3(Math.round(q * 1e6), 7, 3) + (n.y > .5 ? .06 : n.y < -.5 ? -.14 : 0);
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r * j, k.g * j, k.b * j); }
  }
  g.dispose(); if (g !== geo) geo.dispose(); return this;
};
Acc.prototype.box = function (w, h, d, x, y, z, col, rx, ry, rz) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)); m.setPosition(x, y, z); return this.add(new T.BoxGeometry(w, h, d), m, col); };
Acc.prototype.cyl = function (r0, r1, h, seg, x, y, z, col, axis) { const m = new T.Matrix4(); if (axis === 'x') m.makeRotationZ(PI / 2); else if (axis === 'z') m.makeRotationX(PI / 2); m.setPosition(x, y, z); return this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, false), m, col); };
Acc.prototype.mesh = function (name) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); G.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); G.computeVertexNormals(); const me = new T.Mesh(G, MAT); me.name = name; me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; return me; };
const part = (name, f) => { const a = new Acc(); f(a); return a.mesh(name); };
const group = (name, parent) => { const g = new T.Group(); g.name = name; if (parent) parent.add(g); return g; };
const lw = (o, x, y, z) => o.localToWorld(new T.Vector3(x, y, z));

/* ---------------- the span, in metres, in its own frame G: x across the jetty (lat), z along it (fwd), y up from the highest ground under it ---------------- */
const PW = MD.SHAPE.wid, PL = MD.SHAPE.len, PT = MD.SHAPE.th, BLADE = MD.C.BLADE_MM / 1000, PITCH = PW + BLADE;
const J = { BT: .46, BW: .14, BH: .16, BX: .45, Z0: -.5, Z1: .9, POCKET: .03, STOCK: [-.5, -1.42], TRAY: [-.45, -.3], TRAY_H: .1, START: .04, STRING_X: .532, STAKE_Z: [-.9, 1.25] };
const TL = { GRIP: .16, OPEN: .04, JAW_T: .02, JAW_TOP: .09, JAW_TIP: .22, Q0: .11, Q1: .30, SEAT: .006 };   /* the head: plank centre below the wrist when gripped; jaw travel; quill socket bottom below the wrist, in and out */
const BA = { L: .46, SHOULDER: [.4, .62, -.35], STEM: .22, DOWN: 0, UP: .16 };   /* SHOULDER in metres from the roller's origin (its model is drawn at a scale; see mOn) */
const slotZ = (slot, gapMm) => (Number(slot.slice(1)) - 1) * PITCH + ((gapMm === null || gapMm === undefined ? MD.C.BLADE_MM : gapMm) - MD.C.BLADE_MM) / 1000;   /* a plank's centre along the jetty from its place and its gap */
const SC = { G: null, base: 0, site: null, planks: {}, bolts: {}, stockY: 0, tray: [], blade: null, arm: null, stakes: 0, strings: 0 };
const RB = {};
const DM = { boom: null, tool: null, hand: null, handT: null, wrist: null, f: 1, fT: 1, jaw: 0, jawT: 0, cov: 0, quill: 0, quillT: 0, spin: 0, v: 1, tip: null, tipT: null, grip: null, cam: null, SEQ: null, i: -1, focus: 'wide', proud: {} };

function buildPlank(id, marked, old) {
  const g = group('jetty_plank_' + id, SC.G), c = old ? 'old' : 'plank', lo = PT - J.POCKET;
  g.add(part('jetty_plank_wood', a => {
    a.box(PL, lo, PW, 0, -PT / 2 + lo / 2, 0, c);                                                    /* the lower layer, whole */
    for (const sz of [-1, 1]) a.box(PL - .004, PT - .004, .003, 0, 0, sz * (PW / 2 - .001), 'edge');                                 /* the sawn long edges are darker: a gap between two planks reads as a dark line */
    const y = PT / 2 - J.POCKET / 2, px = J.BX, ph = .05;                                              /* the top layer, cut round two square pockets for the bolt heads */
    a.box(PL / 2 - px - ph, J.POCKET, PW, -(PL / 2 + px + ph) / 2, y, 0, c); a.box(PL / 2 - px - ph, J.POCKET, PW, (PL / 2 + px + ph) / 2, y, 0, c); a.box(2 * (px - ph), J.POCKET, PW, 0, y, 0, c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(2 * ph, J.POCKET, PW / 2 - ph, sx * px, y, sz * (PW / 2 + ph) / 2, old ? 'old' : 'plank2');
    for (const sx of [-1, 1]) { a.box(2 * ph - .004, .002, 2 * ph - .004, sx * px, PT / 2 - J.POCKET + .001, 0, 'bearer'); a.cyl(.017, .017, .003, 8, sx * px, PT / 2 - J.POCKET + .002, 0, 'dark'); }
    if (marked) { a.box(.16, PT + .006, PW + .006, PL / 2 - .08 + .003, 0, 0, 'paint'); a.cyl(.036, .036, .003, 9, .16, PT / 2 + .001, .02, 'knot'); a.cyl(.016, .016, .005, 7, .16, PT / 2 + .001, .02, 'dark'); a.box(.11, .002, .012, .16, PT / 2 + .0005, -.03, 'plank2'); }
  }));
  SC.planks[id] = { id, g }; return g;
}
function buildBolt(id) {
  const g = group('jetty_bolt_' + id, SC.G);
  g.add(part('jetty_bolt_steel', a => { a.cyl(.046, .046, .006, 10, 0, .003, 0, 'iron'); a.cyl(.032, .032, .022, 6, 0, .017, 0, 'steel'); a.box(.012, .004, .03, 0, .029, 0, 'red'); a.cyl(.012, .012, .12, 6, 0, -.06, 0, 'steel'); }));
  /* seen from above, a TIGHT bolt differs from a started one: a bright ring shows round its head and a pale bar lies across it, in line with the plank */
  const set = part('jetty_bolt_set', a => { a.cyl(.049, .049, .005, 12, 0, .0045, 0, 'primer'); a.box(.07, .004, .014, 0, .0305, 0, 'primer'); }); set.visible = false; g.add(set);
  SC.bolts[id] = { id, g, set }; return g;
}
function buildSpan() {
  const G = SC.G, lg = (x, z) => H(lw(G, x, 0, z).x, lw(G, x, 0, z).z) - SC.base;       /* ground height in the frame */
  G.add(part('jetty_bearers', a => {
    for (const sx of [-1, 1]) { const x = sx * J.BX; a.box(J.BW, J.BH, J.Z1 - J.Z0, x, J.BT - J.BH / 2, (J.Z0 + J.Z1) / 2, 'bearer');
      for (const z of [-.3, .68]) { const y0 = lg(x, z) - .5, y1 = J.BT - J.BH; a.cyl(.07, .075, y1 - y0, 9, x, (y0 + y1) / 2, z, 'pile'); a.cyl(.08, .08, .02, 9, x, y1 - .06, z, 'iron'); }
      for (let k = 0; k < 4; k++) { const z = k * PITCH; a.box(.07, .022, .07, x, J.BT - J.BH - .011, z, 'steel'); if (k >= 1) { a.cyl(.02, .02, .003, 8, x, J.BT + .0015, z, 'dark'); a.cyl(.034, .034, .002, 8, x, J.BT + .0008, z, 'old'); } } }   /* a captive nut under every fixing; an open bolt hole on top where no plank lies yet */
  }));
  /* setting out: four stakes, two strings along the bearers' outer faces, the gauge board between the shore stakes */
  G.add(part('jetty_setout', a => {
    for (const sx of [-1, 1]) { const x = sx * J.STRING_X; for (const z of J.STAKE_Z) { const y0 = lg(x, z) - .3, y1 = J.BT - .04; a.cyl(.026, .03, y1 - y0, 7, x, (y0 + y1) / 2, z, 'stake'); a.cyl(.03, .03, .03, 7, x, y1 - .1, z, 'string'); SC.stakes++; }
      a.box(.014, .014, J.STAKE_Z[1] - J.STAKE_Z[0], x, J.BT - .14, (J.STAKE_Z[0] + J.STAKE_Z[1]) / 2, 'string'); SC.strings++; }
    const gy = Math.max(lg(-J.STRING_X, J.STAKE_Z[0]), lg(J.STRING_X, J.STAKE_Z[0])) + .02; a.box(2 * J.STRING_X + .1, .03, .09, 0, gy, J.STAKE_Z[0] + .08, 'gauge'); for (const sx of [-1, 1]) a.box(.03, .034, .094, sx * J.STRING_X, gy, J.STAKE_Z[0] + .08, 'red');
  }));
  /* the stock: two sleepers on the ground */
  const sx0 = J.STOCK[0], sz0 = J.STOCK[1], sg = Math.max(lg(sx0 - .4, sz0), lg(sx0 + .4, sz0)); SC.stockY = sg + .1;
  G.add(part('jetty_stock', a => { for (const sx of [-1, 1]) a.box(.1, .5, .5, sx0 + sx * .4, SC.stockY - .25, sz0, 'bearer'); }));
  /* the bolt tray: a drilled block on the shore end of the near bearer */
  G.add(part('jetty_tray', a => { a.box(.2, J.TRAY_H, .22, J.TRAY[0], J.BT + J.TRAY_H / 2, J.TRAY[1], 'red'); a.box(.21, .014, .23, J.TRAY[0], J.BT + .01, J.TRAY[1], 'iron'); for (const dz of [-.05, .05]) a.cyl(.02, .02, .003, 8, J.TRAY[0], J.BT + J.TRAY_H + .0015, J.TRAY[1] + dz, 'dark'); }));
  SC.tray = [[J.TRAY[0], J.BT + J.TRAY_H, J.TRAY[1] - .05], [J.TRAY[0], J.BT + J.TRAY_H, J.TRAY[1] + .05]];
}
/* every plank and bolt the model knows gets one drawn thing, placed from the model's state (used at the start and after a reload) */
function syncDrawn() {
  const F = S.fit;
  for (const id in F.planks) { const p = F.planks[id], w = MD.where(S, id), o = SC.planks[id] || { g: buildPlank(id, p.mark !== 'plain', !!p.given) }, d = SC.planks[id];
    if (w.state === 'stock') d.g.position.set(J.STOCK[0], SC.stockY + PT / 2, J.STOCK[1]); else if (w.state === 'resting' || w.state === 'seated') d.g.position.set(0, J.BT + PT / 2, slotZ(p.slot, p.given ? null : p.gapMm));
    else if (w.state === 'held') { const q = p.carried ? [0, J.BT + PT + .45, slotZ(MD.nextSlot(S), 60)] : [J.STOCK[0], SC.stockY + PT + .45, J.STOCK[1]]; d.g.position.set(q[0], q[1], q[2]); DM.grip = { id, dx: 0 }; DM.jaw = DM.jawT = 1; DM.f = DM.fT = 0; DM.hand.copy(lw(SC.G, q[0], q[1] + TL.GRIP, q[2])); DM.handT.copy(DM.hand); } void o; }
  const ids = Object.keys(F.bolts); let ti = 0;
  for (const id of ids) { const b = F.bolts[id], d = SC.bolts[id] || (buildBolt(id), SC.bolts[id]), m = /^plank:(.+):(A|B)$/.exec(b.place);
    if (b.place === 'tray') { const tslot = SC.tray[ti++ % SC.tray.length]; d.g.position.set(tslot[0], tslot[1], tslot[2]); d.at = 'tray'; }
    else if (m) { d.at = m[1] + ':' + m[2]; DM.proud[id] = b.turn === 'tight' ? 0 : J.START; }
    else { d.at = 'driver'; DM.quill = DM.quillT = 1; } }
  if (F.blade.state === 'inserted') { DM.tip.copy(bladeTip(BA.DOWN)); DM.tipT.copy(DM.tip); }
}
const holeOf = (plankId, end) => { const g = SC.planks[plankId].g; return [g.position.x + (end === 'A' ? -1 : 1) * J.BX, g.position.y + PT / 2 - J.POCKET, g.position.z]; };   /* the seat of a bolt: the pocket floor */
const bladeTip = up => lw(SC.G, -PL / 2 + .04, J.BT + .01 + BA.STEM + up, PW / 2 + BLADE / 2);
const mOn = (node, x, y, z) => { const k = new T.Vector3().setFromMatrixScale(node.matrixWorld).x || 1; return lw(node, x / k, y / k, z / k); };   /* a point given in metres on the robot */
const bladeHome = () => mOn(RB.roller.node, BA.SHOULDER[0] + .14, BA.SHOULDER[1] - .04, BA.SHOULDER[2] + .16);

/* ---------------- the robot (the road demo's way of seating the roller) ---------------- */
function bind(rt, sim) {
  const ri = sim.robots.findIndex(r => r.kind === 'roller'); if (ri < 0) return 0; const node = rt.node(ri); if (!node) return 1; let rb = RB.roller;
  /* THE DEVICE FAULT OF 5 DECEMBER (see road.js): on a real device the page's automatic quality step rebuilds the scene a few seconds in, so the roller gets a NEW node. Nothing of this demo hangs
     on the robot's node: boom, claw, blade arm, span and planks live in one group of their own (jetty_world), which is moved into the new scene, and every frame they are placed from the roller's
     seat (kept here: x, z, yaw) and the model's state. So a new node only has to be taken over: its covers and wheel are found again, the model is not touched. */
  if (rb && rb.node !== node) { V.rebound = (V.rebound || 0) + 1; V.snap = true; }
  if (!rb || rb.node !== node) { const a = node.getObjectByName('shell_l'), b = node.getObjectByName('shell_r'), wheel = node.getObjectByName('wheel_big');
    rb = RB.roller = Object.assign(rb || { x: 0, z: 0, yaw: 0, spin: 0 }, { ri, node, wheel, wheel0: wheel ? wheel.rotation.x : 0, sh: a && b ? { a, b, za: a.rotation.z, zb: b.rotation.z } : null }); }
  return 0;
}
function seat(rb, sim) {
  const n = rb.node, sr = sim.robots[rb.ri], x = rb.x, z = rb.z, fx = Math.sin(rb.yaw), fz = Math.cos(rb.yaw), hf = H(x + fx * .9, z + fz * .9), hb = H(x - fx * .9, z - fz * .9), hc = H(x, z);
  if (sr) { sr.x = x; sr.z = z; sr.yaw = rb.yaw; }
  const p = new T.Vector3(x, Math.max(hc, (hf + hb) / 2) + .02, z); if (n.parent) { n.parent.updateMatrixWorld(true); n.parent.worldToLocal(p); }
  n.rotation.order = 'YXZ'; n.position.copy(p); n.rotation.set(-Math.atan2(hf - hb, 1.8), rb.yaw, 0); n.visible = true; if (rb.wheel) rb.wheel.rotation.x = rb.wheel0; n.updateMatrixWorld(true);
}

/* ---------------- the boom (the road demo's boom), its plank claw with the bolt driver, and the small blade arm ---------------- */
const BK = { MOUNT: [0, .33, -.1], L1: .42 * 2.08, L2: .42 * 2.08, L2X: .95 * 2.08 };
function buildBoom() {
  const g = group('jetty_boom', V.world), mk = (f, par) => { const m = part('jetty_boom_part', f); (par || g).add(m); return m; }, u = g.userData;
  u.base = mk(a => { a.cyl(.1, .13, .1, 10, 0, -.06, 0, 'iron'); a.cyl(.085, .085, .09, 10, 0, .01, 0, 'rust'); }); u.l1 = mk(a => { a.box(.12, .11, 1, 0, 0, .5, ['cream', .22]); a.box(.128, .118, .14, 0, 0, .3, 'blue'); }); u.el = mk(a => { a.cyl(.07, .07, .14, 10, 0, 0, 0, 'rust', 'x'); });
  u.l2 = mk(a => { a.box(.1, .095, 1, 0, 0, .5, ['cream', .22]); a.box(.108, .103, .1, 0, 0, .93, 'yellow'); }); u.rod = mk(a => { a.box(.06, .058, 1, 0, 0, .5, 'steel'); }); u.wr = mk(a => { a.cyl(.05, .05, .07, 8, 0, .02, 0, 'iron'); });
  const t = DM.tool = group('jetty_claw', V.world);
  t.add(part('jetty_claw_head', a => { a.cyl(.05, .055, .05, 8, 0, -.025, 0, 'rust'); a.cyl(.06, .06, .014, 8, 0, -.045, 0, 'yellow'); a.box(.11, .05, .44, 0, -.075, 0, 'iron'); a.box(.114, .054, .1, 0, -.075, 0, 'yellow'); }));
  t.userData.jaws = [-1, 1].map(sz => { const j = part('jetty_claw_jaw', a => { a.box(.26, TL.JAW_TIP - TL.JAW_TOP, TL.JAW_T, 0, -(TL.JAW_TOP + TL.JAW_TIP) / 2, sz * TL.JAW_T / 2, 'iron'); a.box(.264, .016, TL.JAW_T + .004, 0, -TL.JAW_TOP - .008, sz * TL.JAW_T / 2, 'yellow'); a.box(.06, .03, TL.JAW_T + .006, 0, -TL.JAW_TOP + .008, sz * TL.JAW_T / 2, 'iron'); for (const sx of [-1, 1]) a.box(.03, .05, .006, sx * .09, -TL.JAW_TIP + .04, -sz * .002, 'yellow'); }); j.userData.sz = sz; t.add(j); return j; });
  const q = t.userData.quill = group('jetty_driver', t); t.userData.shaft = part('jetty_driver_shaft', a => { a.cyl(.02, .02, 1, 8, 0, -.5, 0, 'steel'); }); q.add(t.userData.shaft);
  const sk = t.userData.sock = group('jetty_driver_socket', q); sk.add(part('jetty_driver_sock', a => { a.cyl(.043, .043, .05, 8, 0, .025, 0, 'iron'); a.cyl(.046, .046, .012, 8, 0, .044, 0, 'yellow'); a.box(.012, .05, .012, .043, .025, 0, 'yellow'); }));
  /* the small arm: a bracket on the roller's side, two links, a stem with the captive blade */
  const ar = SC.arm = group('jetty_blade_arm', V.world), au = ar.userData;
  au.base = mk(a => { a.box(.1, .12, .12, 0, 0, 0, 'rust'); a.cyl(.04, .04, .13, 8, 0, 0, 0, 'iron', 'x'); }, ar); au.l1 = mk(a => { a.box(.05, .05, 1, 0, 0, .5, ['cream', .2]); }, ar); au.el = mk(a => { a.cyl(.035, .035, .08, 8, 0, 0, 0, 'rust', 'x'); }, ar); au.l2 = mk(a => { a.box(.042, .042, 1, 0, 0, .5, 'yellow'); }, ar);
  const bl = SC.blade = group('jetty_blade', V.world); bl.add(part('jetty_blade_steel', a => { a.cyl(.03, .03, .05, 8, 0, 0, 0, 'iron', 'z'); a.box(.024, BA.STEM - .12, .012, 0, -(BA.STEM - .12) / 2, 0, 'iron'); a.box(.07, .12, BLADE, 0, -BA.STEM + .06, 0, 'steel'); a.box(.074, .02, BLADE + .004, 0, -BA.STEM + .125, 0, 'red'); }));
  DM.boom = g; DM.hand = new T.Vector3(); DM.handT = new T.Vector3(); DM.wrist = new T.Vector3(); DM.tip = new T.Vector3(); DM.tipT = new T.Vector3();
}
function span(m, A, B) { m.position.copy(A); const d = B.distanceTo(A); if (d < 1e-5) { m.visible = false; return; } m.visible = true; m.lookAt(B); m.scale.z = d; }
function poseBoom(dt) {
  const R = RB.roller, node = R.node, u = DM.boom.userData, D = DM; node.updateMatrixWorld(true);
  D.f = toward(D.f, D.fT, dt * .8); D.cov = toward(D.cov, D.fT < 1 || D.f < .98 ? 1 : 0, dt * 1.6); D.jaw = toward(D.jaw, D.jawT, dt * 1.6); D.quill = toward(D.quill, D.quillT, dt * 1.4); if (R.sh) { R.sh.a.rotation.z = R.sh.za + D.cov; R.sh.b.rotation.z = R.sh.zb - D.cov; }
  const dh = D.handT.clone().sub(D.hand), dl = dh.length(), sv = D.v * dt; if (dl <= sv) D.hand.copy(D.handT); else D.hand.addScaledVector(dh, sv / dl);
  const M = lw(node, BK.MOUNT[0], BK.MOUNT[1], BK.MOUNT[2]), L1 = BK.L1, dx = D.hand.x - M.x, dz = D.hand.z - M.z, r = hyp(dx, dz), dy = D.hand.y - M.y; let d = hyp(r, dy);
  const L2 = clamp(Math.max(BK.L2, d - .5 * L1), BK.L2, BK.L2X); if (d > L1 + L2 - .01) { d = L1 + L2 - .01; if (D.f < .05 && V.notes.length < 5 && !V.reachNote) { V.reachNote = true; V.notes.push('the boom is at full reach'); } }
  const psi = Math.atan2(dx, dz), a1 = Math.atan2(dy, r) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), ex = Math.cos(a1) * L1, ey = Math.sin(a1) * L1, sc = d / Math.max(1e-6, hyp(r, dy)), b1 = Math.atan2(dy * sc - ey, r * sc - ex);
  const f = D.f, fs = f * f * (3 - 2 * f), psiF = node.rotation.y + PI, P = psi + wrap(psiF - psi) * fs, A = a1 + (.05 - a1) * fs, Bq = b1 + (PI - .1 - b1) * fs, LL = L2 + (BK.L2 - L2) * fs, hx = Math.sin(P), hz = Math.cos(P);
  const E = new T.Vector3(M.x + hx * Math.cos(A) * L1, M.y + Math.sin(A) * L1, M.z + hz * Math.cos(A) * L1), Wp = new T.Vector3(E.x + hx * Math.cos(Bq) * LL, E.y + Math.sin(Bq) * LL, E.z + hz * Math.cos(Bq) * LL);
  D.wrist.copy(Wp); u.base.position.copy(M); u.base.rotation.y = P; span(u.l1, M, E); u.el.position.copy(E); u.el.rotation.set(0, P, 0); const dirF = Wp.clone().sub(E).normalize(); span(u.l2, E, E.clone().addScaledVector(dirF, BK.L2)); span(u.rod, E.clone().addScaledVector(dirF, BK.L2 * .5), Wp); u.wr.position.copy(Wp);
  const t = D.tool, tu = t.userData; t.visible = f < .93; t.position.copy(Wp); t.rotation.set(0, SC.site.yaw, 0);
  for (const j of tu.jaws) j.position.z = j.userData.sz * (PW / 2 + TL.OPEN * (1 - D.jaw));
  const sb = TL.Q0 + (TL.Q1 - TL.Q0) * D.quill; tu.sock.position.y = -sb; tu.sock.rotation.y = D.spin; tu.shaft.scale.y = Math.max(.01, sb - .1); tu.shaft.position.y = -.05; t.updateMatrixWorld(true);
  /* the small arm: shoulder on the roller, its tip carries the blade, always hanging plumb */
  const dt2 = D.tipT.clone().sub(D.tip), l2 = dt2.length(), s2 = .3 * dt; if (l2 <= s2) D.tip.copy(D.tipT); else D.tip.addScaledVector(dt2, s2 / l2);
  const Sh = mOn(node, BA.SHOULDER[0], BA.SHOULDER[1], BA.SHOULDER[2]), au = SC.arm.userData, ddx = D.tip.x - Sh.x, ddz = D.tip.z - Sh.z, rr = hyp(ddx, ddz), ddy = D.tip.y - Sh.y, dd = clamp(hyp(rr, ddy), .05, 2 * BA.L - .005), ps = Math.atan2(ddx, ddz);
  const aa = Math.atan2(ddy, rr) + Math.acos(clamp(dd / (2 * BA.L), -1, 1)), El = new T.Vector3(Sh.x + Math.sin(ps) * Math.cos(aa) * BA.L, Sh.y + Math.sin(aa) * BA.L, Sh.z + Math.cos(ps) * Math.cos(aa) * BA.L);
  au.base.position.copy(Sh); au.base.rotation.y = node.rotation.y; span(au.l1, Sh, El); au.el.position.copy(El); au.el.rotation.set(0, ps, 0); span(au.l2, El, D.tip); SC.blade.position.copy(D.tip); SC.blade.rotation.set(0, SC.site.yaw, 0);
}
/* ---------------- what is drawn follows the model's state ---------------- */
const loc = v => SC.G.worldToLocal(v.clone());
function poseThings() {
  const F = S.fit, hl = loc(DM.hand);
  for (const id in SC.planks) { const w = MD.where(S, id), d = SC.planks[id];
    if (w.state === 'held') { if (!DM.grip || DM.grip.id !== id) { DM.grip = { id, dx: 0 }; } d.g.position.set(hl.x - DM.grip.dx, hl.y - TL.GRIP, hl.z); }
    else if (w.state === 'resting' && DM.jaw >= .999 && Math.abs(hl.y - TL.GRIP - d.g.position.y) < PT) { const face = hl.z - PW / 2 - TL.JAW_T; if (hl.z > d.g.position.z + PW / 2 && face < d.g.position.z + PW / 2) d.g.position.z = Math.max(face - PW / 2, bladeStop(id)); }   /* pushed by the closed claw's face, and only while it touches; the blade in the gap stops it */
  }
  const sockB = lw(DM.tool, 0, -(TL.Q0 + (TL.Q1 - TL.Q0) * DM.quill), 0), sl = loc(sockB);
  for (const id in SC.bolts) { const b = F.bolts[id], d = SC.bolts[id], m = /^plank:(.+):(A|B)$/.exec(b.place);
    if (b.place === 'driver') { d.g.position.set(sl.x, sl.y - TL.SEAT, sl.z); d.g.rotation.y = DM.spin; d.at = 'driver'; }
    else if (m) { const h = holeOf(m[1], m[2]); if (DM.proud[id] === undefined) DM.proud[id] = b.turn === 'tight' ? 0 : J.START; if (b.turn === 'tight') { DM.proud[id] = 0; d.g.rotation.y = 0; } d.set.visible = b.turn === 'tight'; d.g.position.set(h[0], h[1] + DM.proud[id], h[2]); d.at = m[1] + ':' + m[2]; } }
}
function bladeStop(id) { const p = S.fit.planks[id], prev = MD.slotOf(S, 'd' + (Number((p.slot || 'd2').slice(1)) - 1)), pz = prev ? SC.planks[prev].g.position.z : -PITCH, bl = loc(DM.tip); const inGap = bl.y - BA.STEM < J.BT + PT - .02; return pz + PW + (inGap ? BLADE : 0); }
/* measured on the drawn scene (all in the span's frame, metres unless named) */
const MS = {
  plank: id => SC.planks[id].g.position,
  gapMm: id => { const p = S.fit.planks[id], slot = p.slot || MD.nextSlot(S), prev = MD.slotOf(S, 'd' + (Number(slot.slice(1)) - 1)); return ((SC.planks[id].g.position.z - PW / 2) - (SC.planks[prev].g.position.z + PW / 2)) * 1000; },
  contact: (id, sx) => { const p = SC.planks[id].g.position; return Math.abs(p.x) + PL / 2 >= 0 && p.x - PL / 2 < -J.BX && p.x + PL / 2 > J.BX && Math.abs(p.z) < 10 ? (p.y - PT / 2) - J.BT : 1; },
  grip: id => { const p = SC.planks[id].g.position, h = loc(DM.hand), o = TL.OPEN * (1 - DM.jaw), over = h.y - TL.JAW_TIP < p.y + PT / 2 && h.y - TL.JAW_TOP > p.y - PT / 2 && Math.abs(h.x - p.x) < PL / 2;
    return { gripOffset: h.x - p.x, padGapA: over ? Math.abs((h.z - PW / 2 - o) - (p.z - PW / 2)) : 1, padGapB: over ? Math.abs((h.z + PW / 2 + o) - (p.z + PW / 2)) : 1, locked: DM.jaw >= .999 && DM.jawT === 1, battery: 1 }; },
  boltProudMm: id => { const d = SC.bolts[id], m = /^(.+):(A|B)$/.exec(d.at || ''); if (!m) return null; return (d.g.position.y - holeOf(m[1], m[2])[1]) * 1000; },
  bladeBottom: () => loc(DM.tip).y - BA.STEM
};

/* ---------------- the demo: site, script ---------------- */
function demoSite(sim, scene, s) {
  const bay = sim.YP && sim.YP.bays ? sim.YP.bays[0] : null, bx = bay ? bay.x : s.x, bz = bay ? bay.z : s.z, obs = [], v = new T.Vector3(), m4 = new T.Matrix4(), sc = new T.Vector3(), q = new T.Quaternion(), bb = new T.Box3(); let best = null;
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || /^jetty_|^road_|^mount_/.test(o.name)) return; for (let p = o; p; p = p.parent) if (p === RB.roller.node) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, sc); if (hb * sc.y > .7 && rb * sc.x < 9) obs.push({ x: v.x, z: v.z, r: Math.min(2, rb * sc.x * .6) }); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .7 && r < 9 && bb.min.y > -2) obs.push({ x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, r: Math.min(4, r) }); } }); } catch (e) { ERR('site', e); }
  for (const clear of [8, 6.5, 5]) { for (let X = bx - 40; X <= bx + 40; X += 2) for (let Z = bz - 40; Z <= bz + 40; Z += 2) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 25; i++) { const h = root.__li.H(X + (i % 5 - 2) * 1.5, Z + ((i / 5 | 0) - 2) * 1.5); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 1.2) continue;
      let ok = true; for (const o of obs) if (hyp(o.x - X, o.z - Z) < clear + o.r) { ok = false; break; } if (!ok) continue;
      for (let a = 0; a < 8; a++) { const yaw = a * PI / 4, score = (hi - lo) * 4 + hyp(X - bx, Z - bz) * .03; if (!best || score < best.sc) best = { x: X, z: Z, yaw, sc: score, clear }; } }
    if (best) break; }
  return best || { x: bx, z: bz, yaw: 0, sc: -1, clear: 0 };
}
function setCap(t) { if (t === V.cap) return; V.cap = t; if (!DM.el) { const e = DM.el = document.createElement('div'); e.id = 'jetty-cap'; e.style.cssText = 'position:fixed;left:14px;top:14px;z-index:9;max-width:min(640px,calc(100vw - 190px));padding:9px 16px;border-radius:12px;background:rgba(244,238,222,.94);color:#2b2620;font:700 17px/1.3 Georgia,serif;text-align:left;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25)'; document.body.appendChild(e); const c = DM.el2 = document.createElement('div'); c.id = 'jetty-count'; c.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:9;max-width:calc(100vw - 28px);padding:7px 14px;border-radius:12px;background:rgba(43,38,32,.88);color:#f4eede;font:700 15px/1.3 Georgia,serif;pointer-events:none'; document.body.appendChild(c); } DM.el.textContent = t; }
function setCount() { const s = MD.line(S, P_ID); if (s !== V.count) { V.count = s; if (DM.el2) DM.el2.textContent = s; } }
function demoSetup(sim, scene) {
  const R = RB.roller; SC.site = demoSite(sim, scene, sim.robots[R.ri]); const S0 = SC.site, s = Math.sin(S0.yaw), c = Math.cos(S0.yaw), wx = (lat, fwd) => [S0.x + lat * c + fwd * s, S0.z - lat * s + fwd * c];
  let base = -1e9; for (const sx of [-1, 1]) for (const z of [-.3, .68]) { const p = wx(sx * J.BX, z); base = Math.max(base, H(p[0], p[1])); } SC.base = base;
  const G = SC.G = group('jetty_span', V.world); G.position.set(S0.x, base, S0.z); G.rotation.y = S0.yaw; G.updateMatrixWorld(true);
  { const p = wx(-1.75, .5); R.x = p[0]; R.z = p[1]; R.yaw = S0.yaw; seat(R, sim); }
  buildSpan(); buildBoom(); DM.hand.copy(lw(R.node, 0, .5, -.6)); DM.handT.copy(DM.hand); DM.tip.copy(bladeHome()); DM.tipT.copy(DM.tip);
  S = null; if (LOAD) { try { const t = localStorage.getItem(KEY); if (t) { S = MD.restore(t); V.loaded = true; } else V.notes.push('nothing saved to load'); } catch (e) { V.notes.push('the save was refused: ' + (e && e.message)); S = null; } }
  if (!S) S = MD.create({ robot: 'R', slots: 4, bolts: 2, stock: [{ id: P_ID, mark: 'knot' }], previous: PREV });
  syncDrawn(); DM.SEQ = script();
}
/* ask the model for a step with what was measured; a refusal stops the demo with its words on the screen */
function ask(name, f) { let r; try { r = f(); } catch (e) { ERR('model ' + name, e); r = { ok: false, why: 'error', text: String(e && e.message) }; } if (r.ok) V.did.push(name); else { V.refusal = { step: name, why: r.why, text: r.text }; V.halted = name; setCap('Refused: ' + r.text); } return r.ok; }
const wait = s => st => st.t >= s;
const at = (x, y, z) => lw(SC.G, x, y, z);
const go = (x, y, z, v) => { DM.fT = 0; DM.v = v || .9; DM.handT.copy(at(x, y, z)); return DM.f <= .02 && DM.hand.distanceTo(DM.handT) < 1e-5; };
function script() {
  const SEQ = [], D = DM, rem = MD.remaining(S, P_ID), todo = k => rem.indexOf(k) >= 0, add = (ms, cap, fn, tag) => { if (ms === null || todo(ms)) SEQ.push({ cap, fn, tag, ms }); };
  const pk = () => SC.planks[P_ID].g.position, top = () => pk().y + PT / 2, HI = J.BT + PT + .5, zc = () => pk().z;
  add('set_out', 'Set out first: four stakes, two strings pulled tight, and the gauge board for the width', st => { if (!st.did) { st.did = true; if (!ask('set_out', () => MD.setOut(S, { stakes: SC.stakes, strings: SC.strings, taut: true, gaugeMm: (2 * J.STRING_X - .024) * 1000 }))) return false; } return st.t >= 4; }, 'set_out');
  add('bearers', 'Two bearers sit on their piles along the strings. One plank is already bolted down. The next waits in stock: the one with the knot and the blue end', st => { if (!st.did) { st.did = true; if (!ask('bearers', () => MD.seatBearers(S, { bearers: 2, onPiles: true, offLineMm: Math.abs(J.STRING_X - .012 - (J.BX + J.BW / 2)) * 1000 }))) return false; } return st.t >= 5; }, 'bearers');
  /* grip */
  add('pick', 'The claw comes down over the plank\'s balance point', st => { D.jawT = 0; D.quillT = 0; return go(pk().x, top() + .5, zc()) ; }, 'pick');
  add('pick', null, st => go(pk().x, top() - PT / 2 + TL.GRIP, zc(), .3));
  add('pick', 'Its two pads close on the long edges. Only now is the plank in the claw', st => { D.jawT = 1; if (D.jaw < 1) return false; if (!st.did) { st.did = true; const g = MS.grip(P_ID); if (!ask('pick', () => MD.pick(S, P_ID, g))) return false; D.grip = { id: P_ID, dx: g.gripOffset }; } return st.t > 1.2; });
  add('carry', null, st => st.t > 1.5, 'held');
  add('carry', 'Lifted clear, then carried over the bearers', st => { const h = loc(D.hand); if (!go(h.x, HI + TL.GRIP - PT / 2, h.z, .45)) return false; if (!st.did) { st.did = true; if (!ask('carry', () => MD.carry(S, { clear: (pk().y - PT / 2) - SC.stockY, battery: 1 }))) return false; } return true; });
  add('lower', null, st => go(0, HI + TL.GRIP - PT / 2, slotZ(MD.nextSlot(S) || 'd2', 60), .5), 'carry');
  add('lower', 'Lowered across both bearers, a jaw\'s width clear of the last plank', st => go(0, J.BT + PT / 2 + TL.GRIP, slotZ(MD.nextSlot(S) || 'd2', 60), .22));
  add('lower', 'The jaws open. The plank rests on both bearers: the claw has let go', st => { D.jawT = 0; if (D.jaw > 0) return false; if (!st.did) { st.did = true; if (!ask('lower', () => MD.lower(S, { contactA: MS.contact(P_ID, -1), contactB: MS.contact(P_ID, 1), gapMm: MS.gapMm(P_ID), jawsOpen: D.jaw <= .001 }))) return false; D.grip = null; } return st.t > 1.5; });
  add('push_home', null, st => st.t > 2, 'lowered');
  /* push home */
  add('push_home', 'The claw lifts clear, closes, and comes down behind the plank', st => { const h = loc(D.hand); return go(h.x, top() + .3, h.z, .4); });
  add('push_home', null, st => { D.jawT = 1; return go(0, top() + .3, zc() + PW + TL.JAW_T + .04, .4) && D.jaw >= 1; });
  add('push_home', null, st => go(0, top() - PT / 2 + TL.GRIP, loc(D.hand).z, .25));
  add('push_home', 'It pushes the plank home toward the last one', st => { if (!go(0, top() - PT / 2 + TL.GRIP, SC.planks[PREV].g.position.z + PW / 2 + .02 + PW + PW / 2 + TL.JAW_T, .05)) return false; if (!st.settled) { st.settled = true; return false; } if (!st.did) { st.did = true; if (!ask('push_home', () => MD.pushHome(S, { gapMm: MS.gapMm(P_ID) }))) return false; } return st.t > 1; });
  add('insert_blade', null, st => st.t > 1.5, 'pushed');
  /* the blade */
  add('insert_blade', 'The small arm swings out and lowers the spacer blade into the gap', st => { D.focus = 'close'; D.tipT.copy(bladeTip(BA.UP)); return D.tip.distanceTo(D.tipT) < .002; });
  add('insert_blade', null, st => { D.tipT.copy(bladeTip(BA.DOWN)); return D.tip.distanceTo(D.tipT) < .002; });
  add('insert_blade', 'The claw nips the plank against the blade: the gap is one blade wide', st => { if (!go(0, top() - PT / 2 + TL.GRIP, SC.planks[PREV].g.position.z + PW / 2 + BLADE + PW + PW / 2 + TL.JAW_T, .02)) return false; if (!st.settled) { st.settled = true; return false; } if (!st.did) { st.did = true; if (!ask('insert_blade', () => MD.insertBlade(S, { gapMm: MS.gapMm(P_ID), depthMm: (top() - MS.bladeBottom()) * 1000 }))) return false; } return st.t > 1; });
  add('start_A', null, st => { st.h = st.h || loc(D.hand); return go(st.h.x, top() + .45, st.h.z + .03, .3) && st.t > 1.5; }, 'blade_in');
  /* the bolts */
  const startBolt = (end, tag) => { const ms = 'start_' + end, sx = end === 'A' ? -1 : 1;
    const trayPos = () => { const id = MD.trayBolts(S)[0] || S.fit.driver; return SC.bolts[id].g.position; };
    add(ms, 'Bolt ' + end + ': the driver comes down on a bolt in the tray and lifts it out', st => { D.jawT = 0; D.quillT = 1; D.focus = 'close'; if (S.fit.driver) return true; const p = trayPos(); return go(p.x, p.y + TL.SEAT + TL.Q1 + .15, p.z, .5) && D.quill >= 1; });
    add(ms, null, st => { if (S.fit.driver) return true; const p = trayPos(); if (!go(p.x, p.y + TL.SEAT + TL.Q1, p.z, .15)) return false; return ask('take_' + end, () => MD.takeBolt(S, end)); });
    add(ms, null, st => { const h = loc(D.hand); return go(h.x, J.BT + PT + TL.Q1 + .22, h.z, .3); });
    add(ms, 'It is entered in its hole and turned a few turns into the nut under the bearer: started, not tight', st => { const h = holeOf(P_ID, end); return go(h[0], J.BT + PT + TL.Q1 + .22, h[2], .4); });
    add(ms, null, st => { const h = holeOf(P_ID, end); return go(h[0], h[1] + J.START + .025 + TL.SEAT + TL.Q1, h[2], .15); });
    add(ms, null, st => { const h = holeOf(P_ID, end); D.spin += st.dt * 7; if (!go(h[0], h[1] + J.START + TL.SEAT + TL.Q1, h[2], .012)) return false; if (!st.settled) { st.settled = true; return false; } const b = S.fit.driver; if (!ask(ms, () => MD.startBolt(S, end, { proudMm: (SC.bolts[b].g.position.y - h[1]) * 1000, offMm: hyp(SC.bolts[b].g.position.x - h[0], SC.bolts[b].g.position.z - h[2]) * 1000 }))) return false; D.proud[b] = J.START; return true; });
    add(ms, null, st => { const h = loc(D.hand); return go(h.x, J.BT + PT + TL.Q1 + .2, h.z, .3); });
    add(end === 'A' ? 'start_B' : 'withdraw_blade', null, st => st.t > 1.2, tag); };
  startBolt('A', 'bolt_a'); startBolt('B', 'bolt_b');
  add('withdraw_blade', 'Both bolts hold its place, so the blade lifts out. An even gap stays', st => { D.tipT.copy(bladeTip(BA.UP)); if (D.tip.distanceTo(D.tipT) > .002) return false; if (!st.did) { st.did = true; if (!ask('withdraw_blade', () => MD.withdrawBlade(S, { clearMm: (MS.bladeBottom() - top()) * 1000 }))) return false; } return true; });
  add('tighten_A', null, st => { D.tipT.copy(bladeHome()); return D.tip.distanceTo(D.tipT) < .002 && st.t > 1; }, 'blade_out');
  const tight = (end, tag) => { const ms = 'tighten_' + end;
    add(ms, 'Bolt ' + end + ' is turned down flush', st => { D.jawT = 0; D.quillT = 1; D.focus = 'close'; const h = holeOf(P_ID, end); return go(h[0], h[1] + J.START + TL.SEAT + TL.Q1 + .12, h[2], .4) && D.quill >= 1; });
    add(ms, null, st => { const h = holeOf(P_ID, end); return go(h[0], h[1] + J.START + TL.SEAT + TL.Q1, h[2], .12); });
    add(ms, null, st => { const h = holeOf(P_ID, end), b = MD.boltIn(S, P_ID, end).id; D.spin += st.dt * 9; const there = go(h[0], h[1] + TL.SEAT + TL.Q1, h[2], .012); D.proud[b] = Math.max(0, loc(D.hand).y - TL.SEAT - TL.Q1 - h[1]); SC.bolts[b].g.rotation.y = D.spin; if (!there) return false; if (!st.settled) { st.settled = true; return false; } return ask(ms, () => MD.tighten(S, end, { proudMm: MS.boltProudMm(b) })); });
    add(ms, null, st => { const h = loc(D.hand); return go(h.x, J.BT + PT + TL.Q1 + .2, h.z, .3); });
    if (end === 'A') add('tighten_B', null, st => st.t > 1.2, tag); };
  tight('A', 'tight_a'); tight('B', 'tight_b');
  const fold = st => { D.fT = 1; D.quillT = 0; D.jawT = 0; D.handT.copy(lw(RB.roller.node, 0, .5, -.6)); D.tipT.copy(bladeHome()); return D.f >= 1 && D.cov <= 0 && D.tip.distanceTo(D.tipT) < .002; };
  if (S.fit.job || rem.length) {
    SEQ.push({ cap: 'Both bolts are tight. The plank is fixed and safe to walk on', tag: 'tight_b', fn: st => { D.focus = 'close'; return st.t > 4; } });
    SEQ.push({ cap: null, tag: 'stow', fn: st => { D.focus = 'wide'; if (!fold(st)) return false; return !S.fit.job || ask('stow', () => MD.stow(S, { armFolded: D.f >= 1 })); } });
    SEQ.push({ cap: null, tag: 'fixed', fn: wait(3) });
  }
  /* the second sequence: the stock is empty */
  SEQ.push({ cap: 'Back to the stock for the next plank', tag: 'empty', fn: st => { D.focus = 'wide'; D.jawT = 0; return go(J.STOCK[0], SC.stockY + PT + .5, J.STOCK[1], .7); } });
  SEQ.push({ cap: null, fn: st => go(J.STOCK[0], SC.stockY + PT / 2 + TL.GRIP, J.STOCK[1], .3) });
  SEQ.push({ cap: null, tag: 'refused', fn: st => { if (!st.did) { st.did = true; const id = MD.nextPlank(S); let r; if (id) r = { ok: false, text: 'There is another plank in stock (' + id + '): this demo fits one.' }; else r = MD.pick(S, null, { gripOffset: 0, padGapA: 1, padGapB: 1, locked: false, battery: 1 }); V.refusal = { step: 'pick', why: r.why, text: r.text }; setCap('The stock is empty. The claw closes on nothing. "' + r.text + '"'); D.jawT = 1; } return st.t > 5; } });
  SEQ.push({ cap: null, fn: st => { D.jawT = 0; return go(J.STOCK[0], HI + TL.GRIP, J.STOCK[1], .5); } });
  SEQ.push({ cap: 'It comes back with no plank', tag: 'back', fn: st => { if (loc(D.hand).z > -.5) D.focus = 'end'; const z = slotZ(MD.nextSlot(S) || 'd3', null); return go(0, HI + TL.GRIP - .2, z, .5) && st.t > 2; } });
  SEQ.push({ cap: null, fn: st => fold(st) });
  SEQ.push({ cap: '', tag: 'end', fn: st => { if (!st.did) { st.did = true; const u = MD.unfinished(S); setCap('The job stops here. ' + u.text.replace(' The job stops here, unfinished.', '') + ' Nothing is pretended: the deck ends where the planks ran out'); V.unfinished = u; V.done = true; } return false; } });
  return SEQ;
}
function runScript(dt) { let guard = 0; while (!V.halted && DM.i < DM.SEQ.length && guard++ < 6) { if (DM.i < 0) DM.i = 0; const s = DM.SEQ[DM.i]; if (!s) return; s.st = s.st || { t: 0 }; s.st.dt = dt; if (!s.st.t && !s.st.on) { s.st.on = true; if (s.cap) setCap(s.cap); if (s.tag) V.tag = s.tag; } let done = false; try { done = s.fn(s.st); } catch (e) { ERR('step ' + DM.i, e); V.halted = 'error'; return; } s.st.t += dt; if (!done) return; DM.i++; V.step = DM.i; dt = 0; } }

/* The demo owns the camera: from the open end of the span, a little to the far side, so the planks lie across the picture and the roller stands behind them. */
const FOCUS = { wide: { pts: [[-1.25, -1.65], [.75, -1.65], [-1.9, .5], [.8, .9]], az: PI - .55, el: .7, tall: 1.7 }, close: { pts: [[-.85, -.42], [.75, -.42], [-.85, .42], [.75, .42]], az: PI - .35, el: .95, tall: .4 }, end: { pts: [[-.9, -.55], [.85, -.55], [-1.5, .9], [.85, 1.0]], az: .7, el: .6, tall: 1.9 } };
const VIEWS = { side: [PI / 2, .25], top: [.5, 1.2], shore: [PI - .6, .45], near: [-.9, .45] };
function camera(dt, camera3, cam) {
  if (!camera3) return; const S0 = SC.site, D = DM, F = FOCUS[D.focus] || FOCUS.wide, asp = camera3.aspect || innerWidth / Math.max(1, innerHeight), tv = Math.tan((camera3.fov || 30) * PI / 360); let az = F.az, el = F.el; const vw = VIEWS[V.view]; if (vw) { az = vw[0]; el = vw[1]; }
  const base = S0.yaw + az, rx = Math.cos(base), rz = -Math.sin(base), fx0 = Math.sin(base), fz0 = Math.cos(base); let r0 = 1e9, r1 = -1e9, f0 = 1e9, f1 = -1e9;
  for (const q0 of F.pts) { const w = lw(SC.G, q0[0], 0, q0[1]), pr = w.x * rx + w.z * rz, pf = w.x * fx0 + w.z * fz0; r0 = Math.min(r0, pr); r1 = Math.max(r1, pr); f0 = Math.min(f0, pf); f1 = Math.max(f1, pf); }
  const mr = (r0 + r1) / 2, mf = (f0 + f1) / 2, fx = mr * rx + mf * fx0, fz = mr * rz + mf * fz0, wantD = clamp(Math.max((r1 - r0 + .2) / (.84 * 2 * tv * asp), ((f1 - f0) * Math.sin(el) + F.tall * Math.cos(el) + .3) / (.72 * 2 * tv)), 4.8, 30) * (V.zoom || 1);   /* never nearer than 4.8 m: the page's camera clips what is close to it */
  const c = D.cam || (D.cam = { x: fx, z: fz, d: wantD, az, el }), k = 1 - Math.exp(-dt * 1.6); c.x += (fx - c.x) * k; c.z += (fz - c.z) * k; c.d += (wantD - c.d) * (1 - Math.exp(-dt * 1.4));   /* (an exponential ease: the same path at any frame rate) */ c.az += (az - c.az) * k; c.el += (el - c.el) * k; if (V.snap) { c.x = fx; c.z = fz; c.d = wantD; c.az = az; c.el = el; V.snap = false; }
  const b2 = S0.yaw + c.az, gy = SC.base + J.BT, hrel = c.d * Math.sin(c.el), hd = c.d * Math.cos(c.el), ex = c.x + Math.sin(b2) * hd, ez = c.z + Math.cos(b2) * hd;
  camera3.position.set(ex, Math.max(gy + hrel, H(ex, ez) + .5), ez); camera3.lookAt(c.x, gy, c.z); camera3.updateMatrixWorld(true);
  if (cam) { const yT = 'ty' in cam ? (cam.ty = gy) : 0, f = (gy - yT) / Math.max(hrel, .01), hor = hd * (1 + f), py = gy + hrel; cam.theta = b2; cam.tx = c.x - Math.sin(b2) * hd * f; cam.tz = c.z - Math.cos(b2) * hd * f; cam.dist = hyp(hor, py); cam.phi = Math.atan2(py, hor); }
}
try { const st = document.createElement('style'); st.textContent = '#gd > *:not(#gd-right):not(#gd-fade):not(#gd-menu):not(#gs-panel),#gd-right > *:not(#gd-menu-btn):not(#gs-chip),#gd-hint,#gd-strip,#gd-phys,#gd-left,#gd-toast,#gd-compass,#gd-ledgerline,#gd-ledger-btn,#gd-notes-btn,#bd,#bd-main,#mn-goal,#mn-say,#crew-hud,.gd-stopchip{display:none !important}'; document.documentElement.appendChild(st); } catch (e) { /* no page */ }

/* ---------------- the frame ---------------- */
/* one step of at most 1/30 s: a long frame is cut into such steps, so the demo reaches the same states in the same demo-seconds at any frame rate. The roller is seated BEFORE the steps read
   its node as well as after (the page's own frame may have left the node anywhere); how far it had been moved is kept (V.drift) */
function tick(dt, sim) { const n = Math.max(1, Math.ceil(dt / (1 / 30) - 1e-6)); for (let i = 0; i < n; i++) tick1(dt / n, sim); }
function tick1(dt, sim) { V.t += dt; const R = RB.roller; if (R.seated && R.node) { R.node.updateMatrixWorld(true); const e = R.node.matrixWorld.elements; V.drift = Math.max(V.drift || 0, hyp(e[12] - R.x, e[14] - R.z)); } seat(R, sim); R.seated = true;
  runScript(dt); seat(R, sim); poseBoom(dt); poseThings(); setCount(); if (V.tag && V.times[V.tag] === undefined) V.times[V.tag] = V.t; }
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) { T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); }
    SCENE = scene || SCENE; V.cam3 = camera3 || V.cam3; if (!V.world) V.world = group('jetty_world', null); if (SCENE) { let o = V.world; while (o.parent) o = o.parent; if (o !== SCENE) SCENE.add(V.world); }
    if (bind(rt, sim) || !RB.roller) return;
    if (!V.ready) { if (V.failed) return; try { demoSetup(sim, SCENE); } catch (e) { V.failed = true; ERR('setup', e); return; } V.ready = true; V.snap = true; root.LI_JETTY_FIT.on = true; }
    if (V.frozen) dt = 0; const full = Math.min(.1, dt); V.frames++;
    if (dt > 0) for (let n = Math.max(1, Math.round(RATE)); n > 0; n--) tick(RATE < 1 ? full * RATE : full, sim); else tick(0, sim);
    V.camArg = cam; camera(dt, camera3, cam);
  } catch (e) { ERR('frame', e); }
}
/* driven through the page's existing LI_ROAD frame slot, so the page needs no second line for this demo (if the road demo is loaded too, both run) */
{ const prev = root.LI_ROAD && root.LI_ROAD.frame ? root.LI_ROAD : null; root.LI_ROAD = Object.assign({}, prev || { on: false }, { frame: (dt, scene, camera3, cam) => { if (prev) prev.frame(dt, scene, camera3, cam); frame(dt, scene, camera3, cam); }, jettyShim: true }); }
const arr = v => [v.x, v.y, v.z];
root.LI_JETTY_FIT = { on: false, frame, model: MD };
root.__jetty = {
  ready: () => V.ready, MD, state: () => S, errs: () => V.errs.slice(), notes: () => V.notes.slice(), caption: () => V.cap, countLine: () => V.count, step: () => V.step, tag: () => V.tag, steps: () => DM.SEQ ? DM.SEQ.length : 0, done: () => V.done, halted: () => V.halted, refusal: () => V.refusal, did: () => V.did.slice(), loaded: () => V.loaded, site: () => SC.site, robot: 'roller',
  /* the model's word on the marked plank, and what is drawn, measured in the span's frame (metres; x across, y up from the base, z along) */
  model: () => ({ where: MD.where(S, P_ID), remaining: MD.remaining(S, P_ID), line: MD.line(S, P_ID), blade: S.fit.blade.state, boltA: MD.boltState(S, P_ID, 'A'), boltB: MD.boltState(S, P_ID, 'B'), gapMm: S.fit.planks[P_ID].gapMm, traversable: MD.traversable(S, P_ID), count: MD.count(S, P_ID), unfinished: MD.unfinished(S), log: S.fit.log.map(e => e.step), audit: (() => { try { MD.audit(S); return 'ok'; } catch (e) { return e.message; } })() }),
  drawn: () => { const hl = loc(DM.hand), o = { plank: arr(SC.planks[P_ID].g.position), prev: arr(SC.planks[PREV].g.position), planksDrawn: 0, hand: arr(hl), clawCentre: [hl.x, hl.y - TL.GRIP, hl.z], jaw: DM.jaw, fold: DM.f, quill: DM.quill, bearerTop: J.BT, plankT: PT, plankW: PW, plankL: PL, bearerX: J.BX, stock: [J.STOCK[0], SC.stockY + PT / 2, J.STOCK[1]], gapMm: null, bolts: {}, bladeBottom: MS.bladeBottom(), bladeXZ: [loc(DM.tip).x, loc(DM.tip).z], inScene: false, visible: true };
    SCENE.traverse(n => { if (/^jetty_plank_plank-knot$/.test(n.name)) o.planksDrawn++; }); for (let p = SC.planks[P_ID].g; p; p = p.parent) { if (!p.visible) o.visible = false; if (p === SCENE) o.inScene = true; }
    try { o.gapMm = ((o.plank[2] - PW / 2) - (o.prev[2] + PW / 2)) * 1000; } catch (e) { /* none */ }
    for (const id in SC.bolts) { const d = SC.bolts[id]; o.bolts[id] = { at: d.at, pos: arr(d.g.position), proudMm: MS.boltProudMm(id), model: S.fit.bolts[id] ? S.fit.bolts[id].place + (S.fit.bolts[id].turn ? ' ' + S.fit.bolts[id].turn : '') : 'gone' }; }
    o.sock = arr(loc(lw(DM.tool, 0, -(TL.Q0 + (TL.Q1 - TL.Q0) * DM.quill), 0))); return o; },
  report: () => { const out = { added: 0, tris: 0 }; if (!SCENE) return out; SCENE.traverse(o => { if (/^jetty_/.test(o.name)) { out.added++; if (o.isMesh) { const g = o.geometry; out.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } } }); return out; },
  save: () => { const t = MD.snapshot(S); localStorage.setItem(KEY, t); return t.length; }, clearSave: () => localStorage.removeItem(KEY),
  /* test and capture aids: run the demo on with no drawing between (the same small steps), choose a view */
  /* step the demo by a fixed dt, n times (the frame-rate test). jolt: before every step the roller's node is thrown off and turned, as the page's own frame may leave it; the demo must not read that pose */
  step: (dt, n, jolt) => { const sim = root.__li.campstart.rt().sim(), R = RB.roller; for (let i = 0; i < n; i++) { if (jolt && R && R.node) { R.node.rotation.y += jolt; R.node.position.x += jolt * 4; R.node.position.z -= jolt * 3; R.node.updateMatrixWorld(true); } tick(dt, sim); if (V.cam3) camera(dt, V.cam3, V.camArg); } return V.step; },
  times: () => Object.assign({}, V.times), drift: () => V.drift || 0, rebound: () => V.rebound || 0, onNode: () => { const R = RB.roller, n = root.__li.campstart.rt().node(R.ri); let inScene = false; for (let p = R.node; p; p = p.parent) if (p === SCENE) inScene = true; let w = false; for (let p = V.world; p; p = p.parent) if (p === SCENE) w = true; return { same: n === R.node, inScene, world: w, mount: lw(R.node, BK.MOUNT[0], BK.MOUNT[1], BK.MOUNT[2]).distanceTo(DM.boom.userData.base.position), shoulder: mOn(R.node, BA.SHOULDER[0], BA.SHOULDER[1], BA.SHOULDER[2]).distanceTo(SC.arm.userData.base.position), tool: DM.tool.visible }; },
  /* where the work is on the screen: the plank's corners, both bearers' ends, the tray and the claw (while it is shown); x and y from -1 to 1 inside the frame, and the worst of them */
  onscreen: () => { const cam = V.cam3; if (!cam || !SC.G) return null; cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); SC.G.updateMatrixWorld(true); const out = { worst: 0 }, pr = (n, p) => { const v = p.clone().project(cam); out[n] = [+v.x.toFixed(3), +v.y.toFixed(3)]; out.worst = Math.max(out.worst, Math.abs(v.x), Math.abs(v.y), v.z > 1 ? 9 : 0); };
    const pp = SC.planks[P_ID].g.position; let i = 0; for (const sx of [-1, 1]) for (const sz of [-1, 1]) pr('plank' + i++, lw(SC.G, pp.x + sx * PL / 2, pp.y, pp.z + sz * PW / 2)); i = 0; for (const sx of [-1, 1]) for (const z of [J.Z0, J.Z1]) pr('bearer' + i++, lw(SC.G, sx * J.BX, J.BT, z));
    pr('tray', lw(SC.G, J.TRAY[0], J.BT + J.TRAY_H, J.TRAY[1])); if (DM.tool.visible) pr('claw', lw(DM.tool, 0, -.1, 0)); return out; },
  run: s => { const sim = root.__li.campstart.rt().sim(); for (let t = 0; t < s; t += .05) tick(.05, sim); V.snap = true; return V.step; },
  runTo: (tag, max) => { const sim = root.__li.campstart.rt().sim(); let t = 0; for (; t < (max || 600) && V.tag !== tag && !V.done && !V.halted; t += .05) tick(.05, sim); V.snap = true; return V.tag === tag; },
  view: v => { V.view = v; V.snap = true; return !!VIEWS[v]; }, focus: f => { DM.focus = f; V.snap = true; return !!FOCUS[f]; }, freeze: on => { V.frozen = !!on; return V.frozen; }, zoom: k => { V.zoom = k; V.snap = true; return k; }
};
})(typeof window !== 'undefined' ? window : globalThis);
