/* MODULAR MOUNTS: THE NECK ARM AND THE EYE STALKS, page layer. Owner, 5 December 12:20 to 12:30 (GIFT_MASTER_PLAN.md, "heads and eyes follow nature").
   Loaded on a gift page with &level=1, &cart=demo, &head=1, &head=demo or &fit=... (one loader line in islands_look.html); &head=0 switches it off; &headv=1 loads version 1 (the pole, head.js) instead.
   The rules and the motion live in the pure model head/mounts_model.js (mount table, parts, fit rule, joints on springs, the acts). This file is the page half:
     1  STANDARD  with nothing fitted this file adds NOTHING and moves nothing: every robot shows its own head and eyes exactly as its model has them.
     2  FIT       what is fitted comes from a flag for now (the catalogue is a later job): &fit=neck, &fit=stalks, &fit=neck,stalks. &eyes=round (the default) or &eyes=slot picks the stalks' eye style.
                  neck arm    on the roller's head socket (small mount, where its head sits). Built like the loading boom of the cart demo (same paint, chips, rust pins, steel rod; cart.js):
                              a socket collar on the post, a swivel with two lugs, a forked first link on a lean pin, an elbow pin, a sleeve with a two-stage telescope, a wrist pin and a turn puck.
                              The rig's OWN `head` node (lamp and all, its own size) is moved onto the wrist and rides there. Nothing of the head is changed.
                  eye stalk   one on each of the crab's two head mounts (small): ONE BASE where the crab's head was, and from it two stalks, each on a fold hinge, 45 degrees outward when up (a V from
                              the front), three sliding tubes, one eye on a gimbal (it turns about the robot's own up, whatever the stalk's lean). Stowed, each lies flat sideways along the front edge.
                              While a stalk is fitted the crab's OWN head node (visor, lamp and all) is hidden; taking the stalks off shows it again, untouched (only its visible flag is changed).
                              Eye styles: round (a white eyeball with a dark pupil) and slot (a dark ball with dark slats and bright slots across it: the crab's own visor's look).
     3  SENSE     with a part fitted, the acts are tied to what the game already does (read only, as version 1 did): the grip layer's approach and work stages (peer), a refusal (puzzled),
                  setting off after a stand (scan), a tap (look), the charge (droop, pop), nothing to do (a glance; for the neck, now and then a look down at the floor in front of the wheel).
     4  DEMO      &head=demo: the roller close up: standard eyes, then the neck arm is fitted and runs its acts. &head=demo&bot=crab: the crab, then two stalks with round eyes, then with slot eyes
                  (&eyes=slot shows the slot eyes first). The demo owns the camera.
                  The crab is in the crew only on the high tier (three bays); on the low tier the demo loads the crab's own model file and stands it there (a display robot, not a crew member).
   HONEST: nothing here is checked against the scenery or the tool boom (no collision test). The fit is a flag, not an order. A stalk or neck on any other mount is allowed by the rule but not drawn. */
(function (root) {
'use strict';
root.LI_HEAD = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const Q0 = new URLSearchParams(location.search), HQ = Q0.get('head');
if (Q0.get('game') !== 'gift' || HQ === '0' || Q0.get('headv') === '1') return;
const DEMO = HQ === 'demo', BOT = Q0.get('bot') === 'crab' ? 'crab' : 'roller', RATE = clamp(Number(Q0.get('headrate') || 1), .25, 8);
const MD = root.LI_MOUNTS_MODEL; if (!MD) return;
const FLAG = MD.fromFlag(Q0.get('fit'), Q0.get('eyes')), EYES = MD.styleFlag(Q0.get('eyes'));
const NG = MD.PARTS.neck_arm.geo, SG = MD.PARTS.eye_stalk.geo, CRAB_HASH = 'bb1ec8a239';
const PAL = { primer: 0xc9c2a4, rust: 0x8a5230, rust2: 0x6e3f24, iron: 0x3d4144, steel: 0x7c8487, yellow: 0xd9a520, cream: 0xd8cfae, blue: 0x5f7f8f, white: 0xf3efe2, glass: 0x14181c };   /* the cart boom's paints (cart.js), plus the eye */
let T = null, MAT = null, MAT_SLOT = null, _v1, _v2, _q, _q2, _e, _z;
const V = { ready: false, errs: [], t: 0, cam3: null, taps: 0, cap: '', frames: 0, lastTap: null, notes: [], takeovers: 0 };
const S = MD.fitState();                       /* what is fitted, by the model's rule */
const RB = {};                                 /* the robots that have mounts: kind -> { kind, ri, node, own, units: [], B, ... } */
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const H = (x, z) => Math.max(root.__li.H(x, z), -.3);

/* ---------------- geometry: merged, flat shaded, coloured per face, weathered like the boom (cart.js Acc, cut down) ---------------- */
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function Acc() { this.p = []; this.c = []; }
Acc.prototype.add = function (geo, m, col) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); const pos = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), cen = new T.Vector3(), k = new T.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    let key = col, chip = 0; if (Array.isArray(key)) { chip = key[1]; key = key[0]; }
    const q = hash3(Math.round(cen.dot(n) * 400) + Math.round(n.x * 3) * 7 + Math.round(n.y * 3) * 13 + Math.round(n.z * 3) * 29, Math.round((cen.x * (1 - Math.abs(n.x)) + cen.y * 2.7 * (1 - Math.abs(n.y))) * 60), Math.round(cen.z * (1 - Math.abs(n.z)) * 60));
    if (chip && q < chip) key = q < chip * .45 ? 'rust' : q < chip * .75 ? 'rust2' : 'primer';
    k.setHex(PAL[key] === undefined ? 0xff00ff : PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(q * 1e6), 7, 3) + (n.y > .5 ? .06 : n.y < -.5 ? -.12 : 0);
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r * j, k.g * j, k.b * j); }
  }
  g.dispose(); if (g !== geo) geo.dispose(); return this;
};
Acc.prototype.box = function (w, h, d, x, y, z, col) { const m = new T.Matrix4(); m.setPosition(x, y, z); return this.add(new T.BoxGeometry(w, h, d), m, col); };
Acc.prototype.cyl = function (r0, r1, h, seg, x, y, z, col, axis) { const m = new T.Matrix4(); if (axis === 'x') m.makeRotationZ(PI / 2); else if (axis === 'z') m.makeRotationX(PI / 2); m.setPosition(x, y, z); return this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, false), m, col); };
Acc.prototype.ball = function (r, x, y, z, col) { const m = new T.Matrix4(); m.setPosition(x, y, z); return this.add(new T.SphereGeometry(r, 10, 7), m, col); };
Acc.prototype.mesh = function (name) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); G.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); G.computeVertexNormals(); const me = new T.Mesh(G, MAT); me.name = name; me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; return me; };
const part = (name, f) => { const a = new Acc(); f(a); return a.mesh(name); };
const group = (name, parent) => { const g = new T.Group(); g.name = name; if (parent) parent.add(g); return g; };

/* ---------------- the neck arm on the roller's head socket ---------------- */
function buildNeck(rb, mount) {
  const node = rb.node, hd = node.getObjectByName(mount.source.node); if (!hd || !hd.parent) { V.notes.push('this ' + rb.kind + ' has no head node: the neck arm is not drawn'); return null; }
  const par = hd.parent, P0 = hd.position.clone(), off = mount.source.offset, cream = ['cream', .22];
  const u = { type: 'neck', part: 'neck_arm', mount: mount.id, rig: MD.createNeck({ seed: 11 }), hd, par, P0, hdRest: { parent: par, p: hd.position.clone() }, m: null, post: null };
  socketFor(u, rb, mount, node, par, P0, off);
  const g = u.grp = group('mount_neck_arm', par); g.position.set(u.m[0], u.m[1], u.m[2]);
  flange(g);
  const sw = u.sw = group('mount_neck_swivel', g);
  sw.add(part('mount_neck_base', a => { a.cyl(.04, .043, .02, 10, 0, -.023, 0, 'rust'); a.box(.014, .056, .044, .056, -.004, 0, cream); a.box(.014, .056, .044, -.056, -.004, 0, cream); a.box(.126, .012, .044, 0, -.016, 0, cream); a.cyl(.017, .017, .14, 8, 0, 0, 0, 'rust', 'x'); }));
  return neckRest(u, sw, hd, cream);
}
function socketFor(u, rb, mount, node, par, P0, off) {
  /* THE SOCKET. The standard head stands on a thin fixed post in a collar on the body. The arm stands in that collar in place of the post: the post's faces (the only chassis faces above
     clearAbove) are left out of a copy of the chassis geometry while the arm is fitted. The original geometry is kept and put back when the arm is taken off. */
  const sk = mount.source.socket, ch = sk ? node.getObjectByName(sk.node) : null;
  if (ch && ch.isMesh && ch.parent === par && ch.geometry && ch.geometry.index && ch.geometry.attributes.position) { const g0 = ch.geometry, P = g0.attributes.position, ix = g0.index.array, keep = []; let cut = 0, top = -9;
    for (let i = 0; i < ix.length; i += 3) { if (P.getY(ix[i]) > sk.clearAbove || P.getY(ix[i + 1]) > sk.clearAbove || P.getY(ix[i + 2]) > sk.clearAbove) { cut++; top = Math.max(top, P.getY(ix[i]), P.getY(ix[i + 1]), P.getY(ix[i + 2])); } else keep.push(ix[i], ix[i + 1], ix[i + 2]); }
    if (cut > 0 && cut < 80 && Math.abs(top - (P0.y - .06)) < .06) { const g1 = g0.clone(); g1.setIndex(keep); ch.geometry = g1; u.post = { mesh: ch, g0, g1, cut }; u.m = [sk.at[0], sk.at[1] + sk.pivot, sk.at[2]]; } }
  if (!u.m) { u.m = [P0.x + off[0], P0.y + off[1], P0.z + off[2]]; V.notes.push('the head post was not found on this ' + rb.kind + ': the part stands on the head\'s own place'); }
}
/* a flange bolted on the collar (the group's origin is the part's first joint, a little above the collar) */
function flange(g) { g.add(part('mount_socket_flange', a => { a.cyl(.05, .056, .016, 10, 0, -.04, 0, 'iron'); for (let i = 0; i < 4; i++) a.box(.012, .008, .012, Math.cos(i * PI / 2 + .78) * .044, -.03, Math.sin(i * PI / 2 + .78) * .044, 'steel'); })); }
function neckRest(u, sw, hd, cream) {
  const l1 = u.l1 = group('mount_neck_link1', sw);
  l1.add(part('mount_neck_fork', a => { for (const s of [-1, 1]) { a.box(.014, NG.L1 + .03, .034, s * .041, NG.L1 / 2, 0, cream); a.box(.018, .05, .04, s * .041, .075, 0, 'blue'); } a.cyl(.019, .019, .11, 8, 0, NG.L1, 0, 'rust', 'x'); }));
  const l2 = u.l2 = group('mount_neck_link2', l1); l2.position.y = NG.L1;
  l2.add(part('mount_neck_sleeve', a => { a.box(.05, NG.L2 - .02, .05, 0, (NG.L2 - .04) / 2, 0, cream); a.box(.058, .034, .058, 0, NG.L2 - .047, 0, 'yellow'); }));
  u.rodA = part('mount_neck_rod_a', a => { a.box(.034, .21, .034, 0, -.105, 0, 'steel'); a.box(.04, .016, .04, 0, -.008, 0, 'iron'); }); l2.add(u.rodA);
  u.rodB = part('mount_neck_rod_b', a => { a.box(.024, NG.L2, .024, 0, -NG.L2 / 2, 0, 'steel'); }); l2.add(u.rodB);
  const wr = u.wr = group('mount_neck_wrist', l2);
  wr.add(part('mount_neck_wrist_pin', a => { a.cyl(.02, .02, .074, 8, 0, 0, 0, 'iron', 'x'); a.box(.03, .03, .03, 0, -.014, 0, 'yellow'); }));
  const tn = u.tn = group('mount_neck_turn', wr); tn.rotation.order = 'YXZ';
  tn.add(part('mount_neck_puck', a => { a.cyl(.03, .034, .016, 10, 0, .012, 0, 'iron'); }));
  tn.add(hd);                                   /* the robot's own head, untouched, now rides on the wrist */
  return u;
}
function poseNeck(u) {
  const j = u.rig.j, e = j.ext.x * NG.TRAVEL;
  u.sw.rotation.y = j.sw.x; u.l1.rotation.x = j.lean.x; u.l2.rotation.x = j.elbow.x; u.rodA.position.y = NG.L2 - .03 + e / 2; u.rodB.position.y = NG.L2 + e; u.wr.position.y = NG.L2 + e; u.wr.rotation.x = j.wrist.x;
  u.tn.rotation.set(0, j.turn.x, j.roll.x); u.hd.position.set(0, NG.SEAT, 0);
}
function unbuildNeck(u) { u.hdRest.parent.add(u.hd); u.hd.position.copy(u.hdRest.p); if (u.post) { u.post.mesh.geometry = u.post.g0; u.post.g1.dispose(); } drop(u.grp); }

/* ---------------- the camera head on the roller's head socket (version 1's pole, now one more optional part; it takes the head's place and has ONE EYE that glances about) ---------------- */
function buildCamera(rb, mount) {
  const node = rb.node, hd = node.getObjectByName(mount.source.node); if (!hd || !hd.parent) { V.notes.push('this ' + rb.kind + ' has no head node: the camera head is not drawn'); return null; }
  const par = hd.parent, P0 = hd.position.clone(), cream = ['cream', .22];
  const u = { type: 'camera', part: 'camera_head', mount: mount.id, rig: MD.createCamera({ seed: 17 }), hd, par, P0, m: null, post: null, tubes: [] };
  socketFor(u, rb, mount, node, par, P0, mount.source.offset); hd.visible = false;   /* the robot's own head is taken off while this part is on its socket, and put back when it is taken off */
  const g = u.grp = group('mount_camera_head', par); g.position.set(u.m[0], u.m[1], u.m[2]); flange(g);
  const R = [.034, .027, .02], cols = [cream, 'yellow', cream];
  for (let i = 0; i < 3; i++) { const t = part('mount_camera_tube' + i, a => { a.cyl(R[i], R[i], 1, 8, 0, .5, 0, cols[i]); }); const ring = part('mount_camera_ring' + i, a => { a.cyl(R[i] + .009, R[i] + .009, .016, 8, 0, 0, 0, 'iron'); }); g.add(t); g.add(ring); u.tubes.push({ t, ring }); }
  const box = u.box = group('mount_camera_box', g); box.rotation.order = 'YXZ';
  box.add(part('mount_camera_body', a => { a.box(.2, .13, .19, 0, 0, .02, cream); a.box(.206, .03, .196, 0, .052, .02, 'blue'); a.box(.21, .02, .06, 0, -.03, -.03, 'yellow'); a.box(.12, .1, .03, 0, 0, -.088, 'iron'); a.cyl(.03, .034, .03, 8, 0, -.078, 0, 'iron');
    a.cyl(.074, .078, .05, 12, 0, 0, .138, 'iron', 'z'); a.cyl(.062, .062, .012, 12, 0, 0, .162, 'white', 'z'); }));
  const pu = u.pupil = group('mount_camera_pupil', box); pu.position.z = .169;
  pu.add(part('mount_camera_pupil_disc', a => { a.cyl(.03, .03, .008, 12, 0, 0, 0, 'glass', 'z'); a.cyl(.036, .036, .004, 12, 0, 0, -.003, 'blue', 'z'); a.box(.011, .011, .004, .011, .012, .005, 'white'); }));
  u.lid = part('mount_camera_lid', a => { a.box(.16, .13, .012, 0, 0, 0, 'blue'); a.box(.164, .02, .016, 0, -.058, 0, 'iron'); }); u.lid.position.z = .181; box.add(u.lid);
  return u;
}
function poseCamera(u) {
  const j = u.rig.j, CGp = MD.PARTS.camera_head.geo, E = j.h.x * CGp.TRAVEL, top = CGp.SEAT - .078 + E; let y0 = -.03;
  for (let i = 0; i < 3; i++) { const y1 = Math.max(y0 + .004, -.03 + (top + .03) * (i + 1) / 3), q = u.tubes[i]; q.t.position.y = y0; q.t.scale.y = y1 - y0; q.ring.position.y = y1 - .008; y0 = y1; }
  u.box.position.y = CGp.SEAT + E; u.box.rotation.set(-j.pitch.x, j.yaw.x, j.roll.x);
  u.pupil.position.x = j.ex.x * .026; u.pupil.position.y = j.ey.x * .022; { const sc = .2 + .8 * j.lid.x; u.lid.scale.y = sc; u.lid.position.y = .078 - .065 * sc; }   /* open: a short brow over the eye; shut: right down over it */
}
function unbuildCamera(u) { u.hd.visible = true; if (u.post) { u.post.mesh.geometry = u.post.g0; u.post.g1.dispose(); } drop(u.grp); }
function drop(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (g.parent) g.parent.remove(g); }

/* ---------------- an eye stalk on the crab's head base ---------------- */
function buildStalk(rb, mount, style) {
  const node = rb.node, src = mount.source, hd = node.getObjectByName(src.node); if (!hd || !hd.parent) { V.notes.push('this ' + rb.kind + ' has no ' + src.node + ' node: the eye stalk is not drawn'); return null; }
  const par = hd.parent, side = src.side > 0 ? 1 : -1, b = src.base, st = MD.styleFlag(style), cream = ['cream', .2];
  const u = { type: 'stalk', part: 'eye_stalk', mount: mount.id, side, style: st, rig: MD.createStalk({ side, style: st }), hd, par };
  u.m = [hd.position.x + b[0], hd.position.y + b[1], hd.position.z + b[2]];   /* the hinge: against the head node's own place, in the robot's units */
  const g = u.grp = group('mount_eye_stalk_' + (side > 0 ? 'l' : 'r'), par); g.position.set(u.m[0], u.m[1], u.m[2]);
  /* this stalk's half of the ONE base: a block on the body's front ledge from the middle line outward, two lugs and a hinge pin (the two halves meet on the middle line) */
  g.add(part('mount_stalk_base', a => { a.box(.066, .03, .074, 0, -.029, 0, ['blue', .25]); a.box(.07, .008, .08, 0, -.047, 0, 'iron'); for (const z of [-.024, .024]) a.box(.032, .034, .01, 0, -.004, z, 'iron'); a.cyl(.009, .009, .066, 8, 0, 0, 0, 'rust', 'z'); a.box(.012, .008, .012, side * .02, -.011, .03, 'steel'); a.box(.012, .008, .012, side * .02, -.011, -.03, 'steel'); }));
  const fd = u.fd = group('mount_stalk_fold', g);
  fd.add(part('mount_stalk_tube1', a => { a.box(.03, .03, .036, 0, .006, 0, cream); a.cyl(.016, .016, .15, 8, 0, .09, 0, cream); a.cyl(.02, .02, .012, 8, 0, .159, 0, 'iron'); }));
  u.t2 = part('mount_stalk_tube2', a => { a.cyl(.012, .012, .15, 8, 0, -.075, 0, 'yellow'); a.cyl(.015, .015, .008, 8, 0, -.004, 0, 'iron'); }); fd.add(u.t2);
  u.t3 = part('mount_stalk_tube3', a => { a.cyl(.0085, .0085, .15, 8, 0, -.075, 0, 'steel'); a.cyl(.015, .018, .014, 8, 0, .004, 0, 'iron'); }); fd.add(u.t3);
  const eye = u.eye = group('mount_stalk_eye', fd);
  if (st === 'slot') {   /* the crab's own visor in small: a dark ball, wider than it is tall, dark slats standing proud of it, and clean bright slots between them across the front */
    const sc = (x, y) => new T.Matrix4().makeScale(1.15, 1, 1).setPosition(x || 0, y || 0, 0), R0 = .041, rAt = y => Math.sqrt(R0 * R0 - y * y);
    eye.add(part('mount_stalk_slotball', a => { a.add(new T.SphereGeometry(R0, 10, 6), sc(), 'glass'); for (const y of [.027, -.027]) a.add(new T.CylinderGeometry(rAt(y) + .006, rAt(y) + .006, .008, 6, 1, false, -1.2, 2.4), sc(0, y), 'glass'); }));   /* the ball, and a dark bar over and under the slots (front only) */
    if (!MAT_SLOT) MAT_SLOT = new T.MeshBasicMaterial({ color: 0xffc23d });
    const geos = []; for (const y of [.011, -.011]) { const r = rAt(y) + .002, gq = new T.CylinderGeometry(r, r, .011, 6, 1, true, -.9, 1.8); gq.applyMatrix4(sc(0, y)); geos.push(gq.toNonIndexed()); gq.dispose(); }   /* two bright slots across the front; the dark ball shows between them */
    const P = []; for (const gq of geos) { P.push.apply(P, gq.attributes.position.array); gq.dispose(); } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    const sl = new T.Mesh(G, MAT_SLOT); sl.name = 'mount_stalk_slots'; sl.frustumCulled = false; eye.add(sl);
  } else eye.add(part('mount_stalk_eyeball', a => { a.ball(.036, 0, 0, 0, 'white'); a.cyl(.02, .02, .008, 10, 0, 0, .0335, 'glass', 'z'); a.box(.008, .008, .004, .007, .008, .0377, 'white'); }));
  return u;
}
function poseStalk(u) {
  const j = u.rig.j, e = j.ext.x * SG.TRAVEL, a = j.splay.x;
  u.fd.rotation.z = -u.side * a;                                             /* the fold hinge: flat sideways at rest, 45 degrees outward when up */
  u.t2.position.y = .16 + e * .5; u.t3.position.y = SG.SEAT - .03 + e; u.eye.position.y = SG.SEAT + e;
  /* the eye is on a gimbal: it turns about the ROBOT's up and nods, whatever the stalk's lean (so the model's swivel and nod are the eye's true yaw and pitch) */
  _q2.setFromAxisAngle(_z, u.side * a); _e.set(-j.tilt.x, j.sw.x, 0, 'YXZ'); _q.setFromEuler(_e); u.eye.quaternion.copy(_q2).multiply(_q);
}
/* the crab's own head is off while a part that takes its place is fitted (the model's rule), and back, untouched, when it is not */
function syncHead(rb) { if (rb.kind !== 'crab' || !rb.node) return; const hd = rb.node.getObjectByName('head'); if (hd) hd.visible = MD.ownHeadShown(S, rb.kind); }

/* ---------------- fitting (the model decides; this builds what it allows) ---------------- */
function fitOn(kind, mountId, partId, style) {
  const rb = RB[kind]; if (!rb || !rb.node) return { ok: false, why: 'no_robot' }; MD.addRobot(S, kind, kind);
  const r = MD.fit(S, kind, mountId, partId, style === null ? undefined : style); if (!r.ok) return r;
  const u = draw(rb, mountId, partId, r.style);
  if (u) { rb.units.push(u); POSE[u.type](u); } syncHead(rb); return r;
}
function draw(rb, mountId, partId, style) {
  const kind = rb.kind, mount = MD.mountOf(kind, mountId), P = MD.PARTS[partId]; let u = null;
  try { if (P.kind === 'neck' && mount.carries === 'head') u = buildNeck(rb, mount); else if (P.kind === 'camera' && mount.carries === 'head') u = buildCamera(rb, mount); else if (P.kind === 'stalk' && mount.source.base) u = buildStalk(rb, mount, style); else V.notes.push(P.name + ' on ' + kind + ' ' + mountId + ': allowed by the rule, not drawn yet'); } catch (e) { ERR('build', e); }
  return u;
}
/* THE SCENE IS REBUILT when the quality tier changes (by hand, or by the page's own automatic step on a slow device): a new THREE.Scene, a new node for every robot, and a different crew (the crab is in the crew
   only on the high tier). A robot's NEW node takes over everything that was fitted: the model's fit state is not touched, each part is drawn again on the new node and KEEPS ITS RIG (so an act carries on where
   it was), and the head is hidden or shown by the model's rule. A robot that has no node for now (the crew crab on the low tier, outside the demo) keeps its fitted parts waiting in PEND, undrawn. */
const PEND = {}, FLAGGED = {}, GONE = {};   /* GONE: the robot's own record is kept and used again (the demo's steps hold on to it) */
function retire(kind) { const rb = RB[kind]; if (!rb) return; for (const u of rb.units) { try { if (u.type === 'neck') unbuildNeck(u); else if (u.type === 'camera') unbuildCamera(u); else drop(u.grp); } catch (e) { /* gone with its scene */ } } PEND[kind] = rb.units.concat(PEND[kind] || []); rb.units = []; GONE[kind] = rb; delete RB[kind]; }
function takeOver(kind, node, own, ri) {
  retire(kind); const old = PEND[kind] || []; delete PEND[kind]; V.takeovers++;
  const rb = RB[kind] = Object.assign(GONE[kind] || { B: { x: 0, y: 0, z: 0, yaw: 0, k: 1 } }, { kind, ri, node, own, units: [], px: 0, pz: 0, still: 9, key: '', ref: -1, halted: null, wasGoal: false, settle: true, gOff: undefined }); delete GONE[kind];
  MD.addRobot(S, kind, kind); const fitted = MD.fittedOf(S, kind);
  for (const f of fitted) { const was = old.find(u => u.mount === f.mount && u.part === f.part), u = draw(rb, f.mount, f.part, f.style); if (!u) continue; if (was) u.rig = was.rig; rb.units.push(u); POSE[u.type](u); }
  syncHead(rb); return rb;
}
const rootOf = o => { while (o.parent) o = o.parent; return o; };
function unfitOn(kind, mountId) {
  const rb = RB[kind]; if (!rb) return { ok: false, why: 'no_robot' }; const r = MD.unfit(S, kind, mountId); if (!r.ok) return r;
  const i = rb.units.findIndex(u => u.mount === mountId); if (i >= 0) { const u = rb.units[i]; rb.units.splice(i, 1); try { if (u.type === 'neck') unbuildNeck(u); else if (u.type === 'camera') unbuildCamera(u); else drop(u.grp); } catch (e) { ERR('unbuild', e); } } syncHead(rb); return r;
}
const POSE = { neck: poseNeck, stalk: poseStalk, camera: poseCamera };
function unfitAll(kind) { for (const f of MD.fittedOf(S, kind)) unfitOn(kind, f.mount); }

/* ---------------- telling a robot's parts what is going on ---------------- */
function tell(rb, what, p, o) {
  for (const u of rb.units) { const R = u.rig, n = u.type === 'neck';
    if (u.type === 'camera') { if (what === 'peer') MD.camPeer(R, p); else if (what === 'scan') MD.camScan(R); else if (what === 'look' || what === 'floor') MD.camLookAt(R, p, what === 'floor' ? { mood: 'floor', h: .7 } : o); else if (what === 'refused') MD.camRefused(R, p); else if (what === 'track') MD.track(R, p); else if (what === 'rest' || what === 'retract') MD.rest(R); else if (what === 'charge') MD.setCharge(R, p); continue; }
    if (what === 'peer') n ? MD.neckPeer(R, p) : MD.stalkPeer(R, p); else if (what === 'scan') n ? MD.neckScan(R) : MD.stalkScan(R); else if (what === 'look') n ? MD.neckLookAt(R, p, o) : MD.stalkLookAt(R, p, o);
    else if (what === 'refused') n ? MD.neckRefused(R, p) : MD.stalkRefused(R, p); else if (what === 'floor') n ? MD.neckFloor(R, p) : MD.stalkLookAt(R, p, { mood: 'floor' });
    else if (what === 'pop') { if (!n) MD.stalkPop(R); } else if (what === 'retract') { if (!n) MD.stalkRetract(R); else MD.rest(R); } else if (what === 'track') MD.track(R, p); else if (what === 'rest') MD.rest(R); else if (what === 'charge') MD.setCharge(R, p); }
}
const moodOf = rb => rb.units.length ? rb.units[0].rig.mood : 'none';
const freeOf = rb => { const m = moodOf(rb); return m === 'rest' || m === 'idle' || m === 'droop'; };
const lowOf = rb => rb.units.some(u => u.rig.low);
const bodyOf = (rb, u) => { const B = rb.B; return { x: B.x, y: B.y, z: B.z, yaw: B.yaw, k: B.k, mount: u.m }; };

/* ---------------- what the game is doing (read only; version 1's senses) ---------------- */
const WORK = { unfold: 1, hover: 1, descend: 1, close: 1, giveup: 1, raise: 1 }, SET = { over: 1, lowering: 1, open: 1 };
/* is there clear room above this robot? Not when it is parked in its bay, nor anywhere under the bays' solar canopy (within 3 m of a bay's middle; the canopy is 2.95 m deep) */
function roomOf(rb, sim) {
  const sr = sim.robots[rb.ri]; if (!sr) return true; if (sr.state === 'bay') return false;
  const bays = sim.YP && sim.YP.bays ? sim.YP.bays : []; for (const b of bays) if (hyp(b.x - rb.B.x, b.z - rb.B.z) < 3.0) return false; return true;
}
function sense(rb, dt, sim) {
  const sr = sim.robots[rb.ri]; if (!sr) return; const B = rb.B; rb.room = roomOf(rb, sim); for (const u of rb.units) MD.setHeadroom(u.rig, rb.room);
  tell(rb, 'charge', typeof sr.charge === 'number' ? sr.charge : 1);
  const sp = hyp(B.x - rb.px, B.z - rb.pz) / dt; rb.px = B.x; rb.pz = B.z; const moving = sp > .06 && sp < 20;
  let want = null, key = '', busy = false;
  const cart = rb.kind === 'roller' && root.__cart && root.__cart.ready && root.__cart.ready() ? root.__cart : null;
  if (cart) {
    const r = cart.roller(); if (r) { const out = r.fold < .98; busy = out || r.cov > 0;
      if (out && r.hand) { want = _v2.set(r.hand[0], r.hand[1] - .1, r.hand[2]); key = 'hand'; } else if (r.cov > 0 && r.cov < 1 && r.fold >= .98) { const tb = cart.timber(); if (tb) { want = _v2.set(tb.x, tb.y, tb.z); key = 'timber'; } }
      const hl = cart.halted(); if (hl && hl !== rb.halted) tell(rb, 'refused', want); rb.halted = hl;
      if (r.goal && !rb.wasGoal && !busy && !lowOf(rb)) tell(rb, 'scan'); rb.wasGoal = !!r.goal; }
  } else {
    const G = root.__grip && root.__grip.peek ? root.__grip.peek('r' + rb.ri) : null;
    if (G) { const st = G.st, P = G.P; busy = st !== 'idle' && st !== 'approach' && !(st === 'fold' && G.folded);
      if (P && P.mesh) { const pp = P.mesh.position;
        if (st === 'approach') { if (hyp(pp.x - B.x, pp.z - B.z) < 4.5 * B.k) { want = pp; key = 'p' + G.grips; } } else if (WORK[st]) { want = pp; key = 'p' + G.grips; } else if (SET[st] && G.dest) { want = _v2.set(G.dest.x, G.dest.sup, G.dest.z); key = 'd' + G.grips; } }
      const ref = (G.refusals | 0) + (G.retries | 0) + (st === 'refused' ? 1 : 0); if (rb.ref >= 0 && ref > rb.ref) tell(rb, 'refused', want); rb.ref = ref; }
    if (moving) { if (rb.still > .8 && !busy && !want && !lowOf(rb) && moodOf(rb) !== 'tap') tell(rb, 'scan'); rb.still = 0; } else rb.still += dt;
  }
  const m = moodOf(rb);
  if (want) { if (m === 'peer' && rb.key === key) tell(rb, 'track', want); else if (freeOf(rb) || m === 'scan' || (m === 'peer' && rb.key !== key)) { tell(rb, 'peer', want); rb.key = key; } }
  else if (m === 'peer') { tell(rb, 'rest'); rb.key = ''; }
  /* nothing to do for a long while, standing: the neck has a look at the floor in front of its wheel */
  if (!want && !busy && !moving && rb.room && m === 'rest' && rb.still > 20 && rb.units.some(u => u.type === 'neck') && !lowOf(rb)) { rb.still = 0; tell(rb, 'floor', MD.floorAhead(B, 1.05)); }
}

/* ---------------- a tap ---------------- */
function groundAt(cx, cy) {
  const c = V.cam3; if (!c) return null; const el = document.querySelector('canvas'), r = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  c.updateMatrixWorld(true); const o = c.position, d = _v1.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, .5).unproject(c).sub(o).normalize(); let t0 = 0;
  for (let t = 1; t < 600; t += .5) { if (o.y + d.y * t <= H(o.x + d.x * t, o.z + d.z * t)) { let a = t0, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (o.y + d.y * m <= H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return { x: o.x + d.x * b, y: o.y + d.y * b, z: o.z + d.z * b }; } t0 = t; }
  return null;
}
function tapped(cx, cy) {
  if (!V.ready) return; const p = groundAt(cx, cy); if (!p) return; V.taps++; V.lastTap = { x: +p.x.toFixed(2), z: +p.z.toFixed(2) };
  for (const k in RB) { const rb = RB[k]; if (!rb.units.length || !rb.B) continue; const onMe = hyp(p.x - rb.B.x, p.z - rb.B.z) < 1.0 * rb.B.k; tell(rb, 'look', onMe && V.cam3 ? V.cam3.position : p, { mood: 'tap', hold: 2.6 }); }
  if (DEMO) D.hold = Math.max(D.hold, 3.1);
}
function wire() {
  let down = null, n = 0;
  addEventListener('pointerdown', e => { if (!(e.target && e.target.tagName === 'CANVAS')) return; n++; down = n > 1 ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; }, true);
  const up = e => { if (!(e.target && e.target.tagName === 'CANVAS') && !n) return; n = Math.max(0, n - 1); const d = down; down = null; if (e.type === 'pointerup' && d && !n && hyp(e.clientX - d.x, e.clientY - d.y) < 10 && e.timeStamp - d.t < 700) { try { tapped(e.clientX, e.clientY); } catch (x) { ERR('tap', x); } } };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
}

/* ---------------- the demo (&head=demo, &bot=crab) ---------------- */
const D = { i: -1, t: 0, hold: 0, site: null, props: null, steps: null, loops: 0, frozen: false, view: Q0.get('headview') || 'quarter', own: null, ownWait: false };
if (DEMO) { try { const st = document.createElement('style'); st.textContent = '#gd > *:not(#gd-right):not(#gd-fade):not(#gd-menu):not(#gs-panel),#gd-right > *:not(#gd-menu-btn):not(#gs-chip),#gd-hint,#gd-strip,#gd-phys,#gd-left,#gd-toast,#gd-compass,#gd-ledgerline,#gd-ledger-btn,#gd-notes-btn,#bd,#bd-main,#mn-goal,#mn-say,#crew-hud,.gd-stopchip{display:none !important}'; document.documentElement.appendChild(st); } catch (e) { /* no page */ } }
function setCap(t) { if (t === V.cap) return; V.cap = t; if (!D.el) { const e = D.el = document.createElement('div'); e.id = 'head-cap'; e.style.cssText = 'position:fixed;left:14px;top:14px;z-index:9;max-width:min(640px,calc(100vw - 190px));padding:9px 16px;border-radius:12px;background:rgba(244,238,222,.94);color:#2b2620;font:700 16px/1.3 Georgia,serif;text-align:left;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25)'; document.body.appendChild(e); } D.el.textContent = t; }
function demoSite(sim, scene, s) {
  /* open, dry, gentle ground near the bay with nothing tall within 5 m, nor between the robot and where the camera will stand (version 1's way of finding room) */
  const bay = sim.YP && sim.YP.bays ? sim.YP.bays[s.bay] : null, bx = bay ? bay.x : s.x, bz = bay ? bay.z : s.z, obs = [], v = new T.Vector3(), m4 = new T.Matrix4(), sc = new T.Vector3(), q = new T.Quaternion(), bb = new T.Box3(); let best = null;
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || /^mount_|^head_demo/.test(o.name)) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, sc); if (hb * sc.y > .7 && rb * sc.x < 9) obs.push({ x: v.x, z: v.z, r: Math.min(2, rb * sc.x * .6) }); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .7 && r < 9 && bb.min.y > -2) obs.push({ x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, r: Math.min(4, r) }); } }); } catch (e) { ERR('site', e); }
  for (let X = bx - 30; X <= bx + 30; X += 1.5) for (let Z = bz - 30; Z <= bz + 30; Z += 1.5) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 9; i++) { const h = root.__li.H(X + (i % 3 - 1) * 3, Z + ((i / 3 | 0) - 1) * 3); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 1.3) continue;
    for (let a = 0; a < 8; a++) { const yaw = a * PI / 4, ca = yaw + .62, cx = Math.sin(ca), cz = Math.cos(ca); let ok = true;
      for (const o of obs) { const dx = o.x - X, dz = o.z - Z, d = hyp(dx, dz); if (d < 5 + o.r) { ok = false; break; } const tt = clamp(dx * cx + dz * cz, 0, 16), dd = hyp(dx - cx * tt, dz - cz * tt); if (dd < 2 + o.r) { ok = false; break; } }
      if (!ok || root.__li.H(X + cx * 12, Z + cz * 12) < .2) continue; const score = (hi - lo) * 3 + hyp(X - bx, Z - bz) * .05; if (!best || score < best.sc) best = { x: X, z: Z, yaw, sc: score }; } }
  return best || { x: bx, z: bz, yaw: 0, sc: -1 };
}
function demoSeat(rb, sim) {
  const S0 = D.site, node = rb.node;
  if (!rb.own) { const sr = sim.robots[rb.ri]; sr.x = S0.x; sr.z = S0.z; sr.yaw = S0.yaw; }
  if (rb.gOff === undefined) { if (rb.own) { node.position.set(0, 0, 0); node.rotation.set(0, 0, 0); node.updateMatrixWorld(true); rb.gOff = clamp(-new T.Box3().setFromObject(node).min.y, -.05, .3); } else { const w = _v1.setFromMatrixPosition(node.matrixWorld); rb.gOff = clamp(w.y - H(w.x, w.z), -.1, .4); } }
  let gy = H(S0.x, S0.z); if (rb.own) { const s = Math.sin(S0.yaw), c = Math.cos(S0.yaw), r = .9 * rb.B.k; gy = Math.max(gy, H(S0.x + c * r, S0.z - s * r), H(S0.x - c * r, S0.z + s * r), H(S0.x + s * r, S0.z + c * r), H(S0.x - s * r, S0.z - c * r)); }
  const p = _v1.set(S0.x, gy + rb.gOff, S0.z); if (node.parent) { node.parent.updateMatrixWorld(true); node.parent.worldToLocal(p); }
  node.rotation.order = 'YXZ'; node.position.copy(p); node.rotation.set(0, S0.yaw, 0); node.visible = true;
}
/* the crab is not in the low tier's crew: the demo loads the crab's own model file (the same file the camp loads on the high tier) and stands it there */
function loadOwnCrab(scene, k) {
  if (D.ownWait) return; D.ownWait = true;
  const done = () => { try { if (D.own) return; const b64 = root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]; if (!b64 || !T.GLTFLoader) { ERR('crab', 'the crab model file did not load'); return; } const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    new T.GLTFLoader().parse(buf.buffer, '', gl => { const g = gl.scene; g.name = 'head_demo_crab'; g.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material && o.material.name === 'Glow') { const m = o.material.clone(); if (m.emissive) m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; o.material = m; } }); g.scale.setScalar(k); (D.scene || scene).add(g); D.own = g; if (V.notes.length < 12) V.notes.push('the crab is not in this tier\'s crew: the demo stands the crab\'s own model here'); }, e => ERR('crab', e)); } catch (e) { ERR('crab', e); } };
  if (root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]) { done(); return; }
  const s = document.createElement('script'); s.src = '../assets/collector/world_robots/robot_' + CRAB_HASH + '_live.js'; s.onload = done; s.onerror = () => ERR('crab', 'the crab model file is missing'); document.head.appendChild(s);
}
const rel = (B, lat, fwd, up) => { const s = Math.sin(B.yaw), c = Math.cos(B.yaw), x = B.x + lat * c + fwd * s, z = B.z - lat * s + fwd * c; return { x, y: H(x, z) + (up || 0), z }; };
function demoProps(scene) {
  const g = D.props = new T.Group(); g.name = 'head_demo_props';
  D.plank = part('head_demo_plank', a => a.box(1.4, .07, .2, 0, 0, 0, 'primer')); g.add(D.plank);
  const ring = D.ring = new T.Mesh(new T.RingGeometry(.28, .4, 20).applyMatrix4(new T.Matrix4().makeRotationX(-PI / 2)), new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: .9, depthWrite: false })); ring.name = 'head_demo_tap'; ring.visible = false; g.add(ring);
  scene.add(g);
}
function demoSteps(rb) {
  const B = rb.B, piece = () => rel(B, 1.55, .9, .06), tapAt = (lat, fwd) => { const p = rel(B, lat, fwd, .03); D.ring.position.set(p.x, p.y + .04, p.z); D.ring.visible = true; return p; }, L = () => rb.units.find(u => u.side > 0), R = () => rb.units.find(u => u.side < 0);
  if (rb.kind === 'roller') return [
    ['Standard: the roller\'s own head and eyes. Nothing is fitted', 4.5, () => { D.ring.visible = false; unfitAll('roller'); }],
    ['Upgrade part fitted: the neck arm, on the head socket. At rest it folds away small', 4, () => { fitOn('roller', 'head', 'neck_arm'); }],
    ['Before setting off: it unfolds, looks left, looks right', 4.2, () => tell(rb, 'scan')],
    ['Before a grip: the arm swings round and cranes in over the piece', 5.5, () => tell(rb, 'peer', piece())],
    ['A grip is refused: it pulls back, tilts, and comes in for a second look', 4.4, () => tell(rb, 'refused', piece())],
    ['Looking down at the floor in front of its wheel', 5.2, () => tell(rb, 'floor', MD.floorAhead(B, 1.05))],
    ['A tap on the ground: the head turns first, the arm follows', 3.8, () => tell(rb, 'look', tapAt(-1.6, -1.6), { mood: 'tap', hold: 2.8 })],
    ['Low battery: the arm sags and the head hangs', 5.5, () => { D.ring.visible = false; tell(rb, 'charge', .1); }],
    ['Charged: it pops right up', 3.4, () => tell(rb, 'charge', .9)],
    ['Nothing to do: folded away, a slow look round now and then', 6.5, () => { tell(rb, 'rest'); rb.units.forEach(u => { u.rig.idleAt = u.rig.t + 1.2; }); }],
    ['Under a roof (parked in its bay) it stays folded: asked to look round, only the head turns', 4.5, () => { roomAll(rb, false); tell(rb, 'scan'); }],
    ['Another upgrade part for the same socket: the camera head. Pole down; its eye glances about', 6, () => { unfitAll('roller'); fitOn('roller', 'head', 'camera_head'); }],
    ['Camera head: before setting off, up, left, right', 4.2, () => tell(rb, 'scan')],
    ['Camera head: the eye gets to the piece first, then the box turns to it', 5, () => tell(rb, 'peer', piece())],
    ['Camera head: a grip is refused. A squint and a second look', 4.4, () => tell(rb, 'refused', piece())],
    ['Camera head: nothing to do. The pole goes down; the eye keeps looking about and blinks', 6, () => tell(rb, 'rest')]];
  const STY = EYES === 'slot' ? ['slot', 'round'] : ['round', 'slot'], NAME = { round: 'round eyes', slot: 'slot eyes, like the crab\'s own visor' }, both = st => () => { D.ring.visible = false; unfitAll('crab'); fitOn('crab', 'head_l', 'eye_stalk', st); fitOn('crab', 'head_r', 'eye_stalk', st); };
  const up = () => { rb.units.forEach(u => MD.stalkLookAt(u.rig, rel(B, 0, 4, .4), { hold: 9, h: .85 })); }, tap = () => { const p = tapAt(-1.8, -.8); if (R()) MD.stalkLookAt(R().rig, p, { mood: 'tap', hold: 4 }); }, cap = STY[1] === 'slot' ? 'Slot eyes' : 'Round eyes';
  /* a fourth entry = the step that fits what this step shows (the capture and test aid demoHold runs that one first) */
  return [
    ['Standard: the crab\'s own head and eyes. Nothing is fitted', 4.5, () => { D.ring.visible = false; unfitAll('crab'); }],
    ['Upgrade parts fitted: two eye stalks on one base where the head was (' + NAME[STY[0]] + '). The old head is off. Folded down', 4, both(STY[0])],
    ['They pop up when needed: a V, 45 degrees each way', 3, up],
    ['Before setting off: each one looks its own way', 4.2, () => tell(rb, 'scan')],
    ['Both on one thing: a piece close by', 4.5, () => tell(rb, 'peer', piece())],
    ['One keeps watch on the piece. The other turns to a tap', 4.5, tap],
    ['A grip is refused: one ducks, the other cranes, then they swap', 4.2, () => { D.ring.visible = false; tell(rb, 'refused', piece()); }],
    ['Low battery: they sink, eyes down', 4.5, () => tell(rb, 'charge', .1)],
    ['Charged: up they pop', 3, () => tell(rb, 'charge', .9)],
    ['Under a roof (parked in its bay) they stay folded down: only the eyes turn where they lie', 4.5, () => { roomAll(rb, false); tell(rb, 'scan'); }],
    ['Nothing to do: folded down along the front edge. Now and then one peeks out', 9, () => { roomAll(rb, true); tell(rb, 'retract'); const a = L(), b = R(); if (a) a.rig.idleAt = a.rig.t + 2.2; if (b) b.rig.idleAt = b.rig.t + 5; }],
    ['The other eye style: ' + NAME[STY[1]] + '. Folded down', 4, both(STY[1])],
    [cap + ': they pop up', 3, up, 11],
    [cap + ': each one looks its own way', 4.2, () => tell(rb, 'scan'), 11],
    [cap + ': both on a piece close by', 4.5, () => tell(rb, 'peer', piece()), 11],
    [cap + ': one keeps watch on the piece, the other turns to a tap', 4.5, tap, 11],
    [cap + ': under a roof they stay folded down', 4.5, () => { roomAll(rb, false); tell(rb, 'scan'); }, 11]];
}
function roomAll(rb, clear) { rb.room = clear; rb.units.forEach(u => MD.setHeadroom(u.rig, clear)); }
function demoScript(dt, scene, rb) {
  if (!D.props) demoProps(scene); { let o = D.props; while (o.parent) o = o.parent; if (o !== scene) scene.add(D.props); }
  const pc = rel(rb.B, 1.55, .9, .06); D.plank.position.set(pc.x, pc.y, pc.z); D.plank.rotation.y = rb.B.yaw + .5;
  if (!D.steps) D.steps = demoSteps(rb);
  if (D.frozen) return; if (D.hold > 0) { D.hold -= dt; return; }
  D.t -= dt; if (D.t <= 0) demoGoto((D.i + 1) % D.steps.length);
}
function demoGoto(i) { if (!D.steps) return false; D.i = i; if (i === 0) D.loops++; const s = D.steps[i]; if (RB[BOT]) roomAll(RB[BOT], true); D.t = s[1]; setCap(s[0]); try { s[2](); } catch (e) { ERR('demo', e); } return true; }
/* The demo owns the camera: close on the robot. Views: quarter (the default: front quarter), side, front, back, close (the head and the part), top. */
const VIEWS = { yard: [.35, .1, 1.5], yardside: [1.25, .06, 1.5], quarter: [.62, .3, 1], side: [PI / 2, .12, 1], front: [0, .15, 1], back: [PI * .82, .3, 1], close: [.5, .16, .62], top: [.3, .95, 1], face: [.12, .14, .5], topclose: [.0, 1.15, .7] };
function demoCamera(camera3, cam, rb) {
  if (!camera3) return; const B = rb.B, asp = camera3.aspect || innerWidth / Math.max(1, innerHeight), tv = Math.tan((camera3.fov || 30) * PI / 360), k = B.k, vw = VIEWS[D.view] || VIEWS.quarter, crab = rb.kind === 'crab';
  const tall = (crab ? 1.25 : 2.0) * k * vw[2], wide = (crab ? 2.2 : 2.3) * k * vw[2], cy0 = B.y + (crab ? .5 : .78) * k + (vw[2] < 1 ? (crab ? .1 : .16) * k : 0);
  const d = Math.max(.92 * tall / (.74 * 2 * tv), .8 * wide / (.8 * 2 * tv * asp)), el = vw[1], base = B.yaw + vw[0], hd = d * Math.cos(el), hrel = d * Math.sin(el), cy = cy0;
  const ex = B.x + Math.sin(base) * hd, ez = B.z + Math.cos(base) * hd; camera3.position.set(ex, Math.max(cy + hrel, H(ex, ez) + .5), ez); camera3.lookAt(B.x, cy, B.z); camera3.updateMatrixWorld(true);
  if (cam) { const yT = 'ty' in cam ? (cam.ty = cy) : 0, f = (cy - yT) / Math.max(hrel, .01), hor = hd * (1 + f), py = cy + hrel; cam.theta = base; cam.tx = B.x - Math.sin(base) * hd * f; cam.tz = B.z - Math.cos(base) * hd * f; cam.dist = hyp(hor, py); cam.phi = Math.atan2(py, hor); }
}

/* ---------------- the frame (after the camp has placed the robots and the cart demo its roller) ---------------- */
function findRobots(rt, sim, scene) {
  D.scene = scene;
  for (const kind of ['roller', 'crab']) {
    const rb = RB[kind], ri = sim.robots.findIndex(r => r.kind === kind), ownStar = DEMO && kind === BOT && kind === 'crab';
    if (ri >= 0) { const node = rt.node(ri); if (!node) { if (rb && (rb.own || rootOf(rb.node) !== scene)) retire(kind); continue; }
      if (D.own && kind === 'crab' && D.own.parent) D.own.parent.remove(D.own);            /* the crew has its own crab on this tier: the demo's display crab steps aside */
      if (!rb || rb.node !== node || rb.own) takeOver(kind, node, false, ri); else rb.ri = ri; }
    else if (ownStar) {
      if (!D.own) { if (rb) retire(kind); const rr = RB.roller; loadOwnCrab(scene, rr && rr.node ? rr.node.scale.x : 1.6); continue; }
      if (rootOf(D.own) !== scene) { scene.add(D.own); D.own.visible = true; }           /* the display crab is carried over to the new scene */
      if (!rb || rb.node !== D.own || !rb.own) takeOver(kind, D.own, true, -1); }
    else if (rb) retire(kind);                                                            /* no such robot on this tier: nothing of its parts is left drawn */
    if (RB[kind] && !FLAGGED[kind]) { FLAGGED[kind] = true; if (!DEMO) for (const f of FLAG) if (f.kind === kind) fitOn(kind, f.mount, f.part, f.style); }
  }
}
function measure(rb) {
  const node = rb.node, par = node.children[0] && node.children[0].isObject3D && /^collector/.test(node.children[0].name) ? node.children[0] : node; node.updateMatrixWorld(true);
  const e = par.matrixWorld.elements, B = rb.B; B.k = hyp(e[0], e[1], e[2]); B.x = e[12]; B.y = e[13]; B.z = e[14]; B.yaw = node.rotation.y;
}
function frame(dt, scene, camera3, cam) {
  try {
    if (!DEMO && !FLAG.length) return;                                        /* nothing fitted: nothing is done, every robot keeps its own head and eyes */
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) { T = root.THREE; _v1 = new T.Vector3(); _v2 = new T.Vector3(); _q = new T.Quaternion(); _q2 = new T.Quaternion(); _e = new T.Euler(); _z = new T.Vector3(0, 0, 1); MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); wire(); }
    V.cam3 = camera3; findRobots(rt, sim, scene);
    const star = DEMO ? RB[BOT] : null; if (DEMO && !star) return;
    if (DEMO) { if (!D.site) { const rr = RB.roller, s = sim.robots[star.own ? (rr ? rr.ri : 0) : star.ri]; D.site = demoSite(sim, scene, s); } measure(star); demoSeat(star, sim); }
    for (const k in RB) { const rb = RB[k]; measure(rb); if (!V.ready || rb.settle) { rb.settle = false; rb.px = rb.B.x; rb.pz = rb.B.z; } }
    V.ready = true;
    if (dt > 0 && !V.manual) { V.frames++; tick(DEMO ? dt * RATE : dt, scene, star, sim); }
    poseAll(); if (DEMO) demoCamera(camera3, cam, star); else if (V.parkCam && RB[V.parkCam]) demoCamera(camera3, cam, RB[V.parkCam]);
  } catch (e) { ERR('frame', e); }
}
/* one frame's time, the same at any frame rate: a long frame is cut into sub-steps of at most 1/30 s (at most 2 s is made up at once), so the demo's script and the springs keep one pace */
function tick(dt, scene, star, sim) {
  dt = Math.min(dt, 2); V.t += dt; if (!DEMO) { for (const k in RB) if (RB[k].units.length && !RB[k].own) sense(RB[k], dt, sim); }
  for (let rem = dt; rem > 1e-9;) { const h = Math.min(rem, 1 / 30); rem -= h; if (DEMO) demoScript(h, scene, star); if (!(DEMO && D.frozen)) stepAll(h); }
}
function stepAll(d) { for (const k in RB) { const rb = RB[k]; for (const u of rb.units) MD.step(u.rig, d, bodyOf(rb, u)); } }
function poseAll() { for (const k in RB) for (const u of RB[k].units) POSE[u.type](u); }
const trisOf = o => { let n = 0; o.traverse(m => { if (m.isMesh && m.geometry && !(m.parent && /^head/.test(m.name))) { const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return n; };
const wpos = o => { const p = o.getWorldPosition(new T.Vector3()); return [p.x, p.y, p.z]; }, wdir = o => { const f = new T.Vector3(0, 0, 1).transformDirection(o.matrixWorld); return [f.x, f.y, f.z]; };
root.LI_HEAD = { on: true, frame };
root.__mounts = {
  ready: () => V.ready, demo: DEMO, bot: BOT, flag: FLAG.slice(), errs: () => V.errs.slice(), notes: () => V.notes.slice(), MD, caption: () => V.cap, loops: () => D.loops, step: () => D.i, steps: () => D.steps ? D.steps.map(s => s[0]) : [], taps: () => V.taps, lastTap: () => V.lastTap,
  fitted: () => { const o = {}; for (const k in S) o[k] = MD.fittedOf(S, k); return o; },
  /* measured on the drawn scene: how many nodes this file has added, where each robot's own head is and what it hangs on, and each fitted part */
  report: () => {
    const TT = root.THREE, out = { added: 0, tris: 0, robots: {} }; let sc = null; try { const rt = root.__li.campstart.rt(), sim = rt.sim();
      sim.robots.forEach((r, i) => { if (r.kind !== 'roller' && r.kind !== 'crab') return; const n = rt.node(i); if (!n) return; n.updateMatrixWorld(true); sc = n; while (sc.parent) sc = sc.parent; const hd = n.getObjectByName('head'); let vis = !!hd; for (let o = hd; o; o = o.parent) if (!o.visible) vis = false; let under = false; for (let o = hd; o; o = o.parent) if (o === n) under = true;
        const p = hd ? hd.getWorldPosition(new TT.Vector3()) : null, lp = p ? n.worldToLocal(p.clone()) : null, f = hd ? new TT.Vector3(0, 0, 1).transformDirection(hd.matrixWorld) : null;
        out.robots[r.kind] = { i, head: !!hd, headParent: hd && hd.parent ? hd.parent.name : null, headVisible: vis, headUnderRobot: under, headScale: hd ? +hd.scale.x.toFixed(3) : 0, headLocal: lp ? [lp.x, lp.y, lp.z] : null, headWorld: p ? [p.x, p.y, p.z] : null, face: f ? [f.x, f.y, f.z] : null, headMeshes: hd ? (() => { let c = 0; hd.traverse(o => { if (o.isMesh) c++; }); return c; })() : 0 }; });
      if (D.own && RB.crab && RB.crab.own) { sc = D.own; while (sc.parent) sc = sc.parent; D.own.updateMatrixWorld(true); const hd = D.own.getObjectByName('head'); let vis = !!hd, meshes = 0, shown = 0; for (let o = hd; o; o = o.parent) if (!o.visible) vis = false; if (hd) hd.traverse(o => { if (o.isMesh) { meshes++; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; if (v) shown++; } });
        const p = hd ? hd.getWorldPosition(new TT.Vector3()) : null, bb = hd ? new TT.Box3().setFromObject(hd) : null;   /* the box is measured whether the head is on show or not */
        out.robots.crab = { i: -1, own: true, head: !!hd, headParent: hd && hd.parent ? hd.parent.name : null, headVisible: vis, headFlag: hd ? hd.visible : null, headMeshes: meshes, headMeshesShown: shown, headScale: hd ? +hd.scale.x.toFixed(3) : 0, headLocal: hd ? [hd.position.x, hd.position.y, hd.position.z] : null, headQuat: hd ? hd.quaternion.toArray() : null, headWorld: p ? [p.x, p.y, p.z] : null, headBox: bb ? [[bb.min.x, bb.min.y, bb.min.z], [bb.max.x, bb.max.y, bb.max.z]] : null, eyes: MD.eyesOf(S, 'crab') }; }
      if (sc) sc.traverse(o => { if (/^mount_/.test(o.name)) { out.added++; if (o.isMesh) { const g = o.geometry; out.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } } }); } catch (e) { out.err = String(e && e.message || e); }
    return out; },
  units: () => { const out = []; for (const k in RB) { const rb = RB[k]; rb.node.updateMatrixWorld(true); for (const u of rb.units) { const R = u.rig, o = { robot: k, type: u.type, mount: u.mount, mood: R.mood, low: R.low, room: R.room, stowed: MD.stowed(R), acts: R.acts, joints: MD.joints(R), log: R.log.slice(), inScene: (() => { let o2 = u.grp; while (o2.parent) o2 = o2.parent; return !!o2.isScene; })(), visible: u.grp.visible && rb.node.visible, base: wpos(u.grp), tris: trisOf(u.grp) };
      if (u.type === 'neck') { const g = MD.neckGaze(R); o.gaze = { yaw: g.yaw, pitch: g.pitch }; o.head = wpos(u.hd); o.face = wdir(u.hd); o.wrist = wpos(u.wr); o.elbow = wpos(u.l2); o.headOnWrist = u.hd.parent === u.tn; o.modelHead = MD.neckHeadAt(R, bodyOf(rb, u)); }
      else if (u.type === 'camera') { o.gaze = MD.camGaze(R); o.head = wpos(u.box); o.face = wdir(u.box); o.pupil = [u.pupil.position.x, u.pupil.position.y]; o.lidY = u.lid.position.y; o.ownHeadVisible = u.hd.visible; o.blinks = R.blinks; o.saccades = R.saccades; }
      else { o.gaze = MD.stalkGaze(R); o.eye = wpos(u.eye); o.face = wdir(u.eye); o.side = u.side; o.modelEye = MD.stalkEyeAt(R, bodyOf(rb, u)); o.style = u.style; o.slots = !!u.eye.getObjectByName('mount_stalk_slots'); o.ball = !!u.eye.getObjectByName('mount_stalk_eyeball');
        const ax = new T.Vector3(0, 1, 0).transformDirection(u.fd.matrixWorld), rt = new T.Vector3(1, 0, 0).transformDirection(rb.node.matrixWorld), fw = new T.Vector3(0, 0, 1).transformDirection(rb.node.matrixWorld), bx = new T.Box3().setFromObject(u.grp); o.axis = [ax.x, ax.y, ax.z]; o.axisOut = ax.dot(rt); o.axisFwd = ax.dot(fw); o.top = bx.max.y; o.box = [[bx.min.x, bx.min.y, bx.min.z], [bx.max.x, bx.max.y, bx.max.z]]; }
      o.target = R.target ? [R.target.x, R.target.y, R.target.z] : null; out.push(o); } } return out; },
  /* the parked view: is there room, how high the robot's own head and everything fitted reach, and how high the roof over it is (a ray straight down onto the robot, the robot itself left out) */
  parked: kind => { const rb = RB[kind || 'roller'], TT = root.THREE; let node = rb ? rb.node : null, st = null, room = null; try { const rt = root.__li.campstart.rt(), sim = rt.sim(), ri = sim.robots.findIndex(r => r.kind === (kind || 'roller')); if (ri < 0) return null; node = node || rt.node(ri); st = sim.robots[ri].state; if (rb) { measure(rb); room = roomOf(rb, sim); } } catch (e) { return null; }
    if (!node) return null; node.updateMatrixWorld(true); const all = new TT.Box3().setFromObject(node), w = node.getWorldPosition(new TT.Vector3()); let top = -1e9, ownTop = -1e9; const bb = new TT.Box3();
    node.traverse(o => { if (!o.isMesh || !o.geometry) return; let vis = true, mine = false, head = false; for (let q = o; q && q !== node.parent; q = q.parent) { if (!q.visible) vis = false; if (/^mount_/.test(q.name)) mine = true; if (q.name === 'head') head = true; } if (!vis) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (mine || head) top = Math.max(top, bb.max.y); if (!mine) ownTop = Math.max(ownTop, bb.max.y); });
    let sc = node; while (sc.parent) sc = sc.parent; let roofY = null; const rc = new TT.Raycaster(), under = o => { for (let q = o; q; q = q.parent) if (q === node || /^head_demo/.test(q.name)) return true; return false; };
    for (const [dx, dz] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) { rc.set(new TT.Vector3(w.x + dx, w.y + 40, w.z + dz), new TT.Vector3(0, -1, 0)); const hits = []; sc.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || under(o) || !o.geometry || !o.geometry.attributes.position || o.geometry.attributes.position.count > 60000) return; try { for (const h of rc.intersectObject(o, false)) if (h.point.y > w.y + .6) hits.push(h); } catch (e) { /* not a thing a ray can meet */ } }); hits.sort((a, b) => b.point.y - a.point.y); if (hits.length) { const y = hits[hits.length - 1].point.y; roofY = roofY === null ? y : Math.min(roofY, y); } }
    return { state: st, room, base: w.y, top, ownTop, allTop: all.max.y, roofY }; },
  parkCam: (kind, view) => { V.parkCam = kind || 'roller'; if (view) D.view = view; return true; },   /* a capture aid: the camera stands close on a robot where it is (in its bay), the robot is not moved */
  manual: on => { V.manual = !!on; return V.manual; },   /* a test aid: the page's own frames stop moving time on; tickBy does it instead */
  takeovers: () => V.takeovers, pending: () => { const o = {}; for (const k in PEND) o[k] = PEND[k].length; return o; }, quality: () => root.__li.quality ? (typeof root.__li.quality === 'function' ? root.__li.quality() : root.__li.quality) : null,
  /* is the robot on the screen? its middle, half its height up, projected by the camera in use */
  onScreen: kind => { const rb = RB[kind || BOT], c = V.cam3; if (!rb || !c || !rb.node) return { ok: false, why: 'no robot' }; let inScene = rootOf(rb.node).isScene === true, vis = true; for (let o = rb.node; o; o = o.parent) if (!o.visible) vis = false; measure(rb); c.updateMatrixWorld(true); const v = new T.Vector3(rb.B.x, rb.B.y + .5 * rb.B.k, rb.B.z).project(c); return { ok: inScene && vis && v.z < 1 && Math.abs(v.x) < .9 && Math.abs(v.y) < .9, inScene, vis, x: v.x, y: v.y, own: !!rb.own }; },
  /* run the frame's time on by hand, in frames of a chosen length (a test of the pace at different frame rates) */
  tickBy: (secs, frameDt) => { try { const rt = root.__li.campstart.rt(), sim = rt.sim(), star = DEMO ? RB[BOT] : null; if (DEMO && !star) return false; for (let t = 0; t < secs - 1e-9; t += frameDt) tick(Math.min(frameDt, secs - t), D.scene, star, sim); poseAll(); return true; } catch (e) { ERR('tickBy', e); return false; } },
  body: kind => { const rb = RB[kind || BOT]; return rb ? Object.assign({ ri: rb.ri, own: !!rb.own }, rb.B) : null; },
  /* capture and test aids: hold the demo on one step, run the model on by a fixed time (no waiting), choose the camera's view, fit and unfit by the model's rule */
  demoHold: i => { D.frozen = true; if (i >= 1) demoGoto(0); if (i > 1) { demoGoto(D.steps && D.steps[i] && D.steps[i][3] ? D.steps[i][3] : 1); const d = 1 / 60; for (let t = 0; t < 1.5; t += d) stepAll(d); } return demoGoto(i); }, demoStep: i => demoGoto(i), demoRun: () => { D.frozen = false; }, advance: s => { const d = 1 / 60; for (let t = 0; t < s; t += d) stepAll(d); poseAll(); return true; }, view: v => { D.view = v; return !!VIEWS[v]; },
  eyes: EYES, fit: (kind, mount, partId, style) => fitOn(kind, mount, partId, style), unfit: (kind, mount) => unfitOn(kind, mount), tell: (kind, what, p, o) => { const rb = RB[kind]; if (rb) tell(rb, what, p, o); return !!rb; },
  screenOf: (x, y, z) => { const c = V.cam3; if (!c) return null; const v = new T.Vector3(x, y, z).project(c), el = document.querySelector('canvas'), r = el.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, front: v.z < 1 }; },
  groundAt: (cx, cy) => groundAt(cx, cy), site: () => D.site, H: (x, z) => H(x, z)
};
})(typeof window !== 'undefined' ? window : globalThis);
