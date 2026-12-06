/* ROAD WORK PARTS, TOW HITCH AND TRAILER, page layer. Owner, 5 December 14:55 to 15:10 (GIFT_MASTER_PLAN.md). Drawings: atlas/sheet05_path_work.jpg, atlas/sheet04_heavy_tools_cargo.jpg.
   Loaded only on a gift page with &road=demo or with a road word in &fit= (one loader line and one frame-hook line in islands_look.html). With neither, this file is never fetched.
   The rules live in the pure model head/road_model.js (frames, mounts, parts, fit rule with payload and tip, towing, counted stone). This file is the page half:
     1  FIT    &fit=hopper, spreader, blade, rake, hitch, trailer, comma lists, an optional robot in front (&fit=roller:hopper,roller:spreader,collector:hitch,collector:trailer).
               No robot named = the roller. The model decides; what it allows is built on the robot's own node, at the mount, in metres (one real size on every robot), in the cart boom's paints.
               hopper     an open bin on four legs. On the roller's back deck it stands on a bolted subframe with two struts down to the tail; on a trailer its feet bolt to the bed.
               spreader   a paddle drum between two end plates behind the tail, on two arms from a bolted plate, with a feed funnel under the hopper's spout.
               front blade   two arms on pivot plates at the drum's axle, a cross tube, a curved blade on a centre pin: lift and tilt.     edging rake   the same arms, a bar with tines: lift.
               tow hitch  a bolted plate, a stub and a clevis with a pin.      trailer   towed, not fitted: one axle, a bed with low sides, an A-frame drawbar with an eye.
               The trailer is pulled by its eye: every step its axle is drawn toward the hitch pin along the line between them (a pulled thing), never moved sideways.
     2  DEMO   ?game=gift&level=1&road=demo : the demo owns the camera and seats the two robots itself (the roller and the collector of the low tier). Steps: the roller as it is; hopper and
               spreader fitted; its scoop digs small stones from a pile, carries them in its bucket and tips them into the hopper; it drives and the spreader lays a strip; it rolls back over the strip with its own drum; the collector
               is refused the hopper, takes a hitch and a trailer with the hopper on it, and tows it round a corner. &roadhold=1 holds it at the first step with the &fit= parts on (captures).
     STONE     every small stone drawn is a third of a kg of the model's count (3 chips = 1 kg). A chip is in the pile, in the scoop's bucket, falling, in the hopper, or on the ground: never made, never lost.
   HONEST: fitting is not acted out (a part is there from one step to the next). The boom is the cart demo's boom with a clam bucket; it is not checked against the robot's body or the hopper.
           A stone passes from the hopper to the spreader unseen (inside the spout and funnel). Only the roller and the collector are drawn; the crab and the screw barge are in the rules only.
           A spreader and a hitch on the same roller overlap behind the tail (not resolved). Nothing here is wired to the paths ledger, the crew or the catalogue. */
(function (root) {
'use strict';
root.LI_ROAD = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift') return;
const MD = root.LI_ROAD_MODEL; if (!MD) return;
const GARDEN = Q0.get('garden') === '1' && !Q0.get('road');   /* the first garden plot (garden_plot.js) uses the kit the same way the first real road does */
const DEMO = Q0.get('road') === 'demo', LAY = Q0.get('road') === '1' || GARDEN, FLAG = MD.fromFlag(Q0.get('fit')), HOLD = DEMO && !!Q0.get('roadhold'), RATE = clamp(Number(Q0.get('roadrate') || 1), .25, 8), LOW = Q0.get('q') === 'low';
if (!DEMO && !FLAG.length && !LAY) return;   /* LAY (&road=1): the first real road (road_lay.js) uses this file's parts, boom and stones through LI_ROAD.kit */
const PAL = { primer: 0xc9c2a4, rust: 0x8a5230, rust2: 0x6e3f24, iron: 0x3d4144, steel: 0x7c8487, rubber: 0x232526, wood: 0x9a7b55, wood2: 0xb39468, yellow: 0xd9a520, cream: 0xd8cfae, blue: 0x5f7f8f, red: 0xb5442e };   /* the cart boom's paints (cart.js) */
const CHIPS_PER_KG = 3, STRIP_W = .66, R_DRUM = .68, GRAB_KG = 10, PILE_KG = 48, HITCH_Z = -.19;
let T = null, MAT = null, SCENE = null;
const V = { ready: false, errs: [], notes: [], t: 0, frames: 0, cap: '', count: '', step: -1, done: false, cam3: null, view: Q0.get('roadview') || '', results: [], slip: 0, gapMax: 0, refusal: null };
const W = MD.create();
const RB = {};                                 /* robots by kind: { kind, ri, node, par, k, B, x, z, yaw, v, spin, wheel } */
const U = [];                                  /* what is drawn: { unit, mount, part, grp, ... } */
const TR = {};                                 /* trailers by unit id: { id, G, pose: { x, z, yaw, spin }, robot } */
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const H = (x, z) => Math.max(root.__li.H(x, z), -.3);

/* ---------------- geometry: merged, flat shaded, coloured per face, weathered like the boom (cart.js Acc) ---------------- */
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function Acc() { this.p = []; this.c = []; }
Acc.prototype.add = function (geo, m, col) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); const pos = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), cen = new T.Vector3(), k = new T.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    let key = typeof col === 'function' ? col(cen, n) : col, chip = 0; if (Array.isArray(key)) { chip = key[1]; key = key[0]; }
    const q = hash3(Math.round(cen.dot(n) * 40) + Math.round(n.x * 3) * 7 + Math.round(n.y * 3) * 13 + Math.round(n.z * 3) * 29, Math.round((cen.x * (1 - Math.abs(n.x)) + cen.y * 2.7 * (1 - Math.abs(n.y))) * 9), Math.round(cen.z * (1 - Math.abs(n.z)) * 9));
    if (chip && q < chip) key = q < chip * .45 ? 'rust' : q < chip * .75 ? 'rust2' : 'primer';
    k.setHex(PAL[key] === undefined ? 0xff00ff : PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(q * 1e6), 7, 3) + (n.y > .5 ? .06 : n.y < -.5 ? -.12 : 0);
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r * j, k.g * j, k.b * j); }
  }
  g.dispose(); if (g !== geo) geo.dispose(); return this;
};
Acc.prototype.box = function (w, h, d, x, y, z, col, rx, ry, rz) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)); m.setPosition(x, y, z);
  if (Array.isArray(col) && Math.max(w, h, d) > .2) { const v = new T.Vector3(), c = []; for (const sy of [-1, 1]) for (const q of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(q[0] * w / 2, sy * h / 2, q[1] * d / 2).applyMatrix4(m); c.push([v.x, v.y, v.z]); } return this.hexa(c, col); }   /* a big weathered box: in panels (see hexa) */
  return this.add(new T.BoxGeometry(w, h, d), m, col); };
Acc.prototype.cyl = function (r0, r1, h, seg, x, y, z, col, axis) { const m = new T.Matrix4(); if (axis === 'x') m.makeRotationZ(PI / 2); else if (axis === 'z') m.makeRotationX(PI / 2); m.setPosition(x, y, z); return this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, false), m, col); };
/* a bar from p to q (arrays), w wide and h high */
Acc.prototype.span = function (p, q, w, h, col) { const a = new T.Vector3(p[0], p[1], p[2]), b = new T.Vector3(q[0], q[1], q[2]), m = new T.Matrix4().lookAt(b, a, new T.Vector3(0, 1, 0)); m.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return this.add(new T.BoxGeometry(w, h, a.distanceTo(b)), m, col); };
/* a plate w wide (along x) and th thick, from (z0, y0) to (z1, y1) in the side view, at x */
Acc.prototype.plate = function (z0, y0, z1, y1, w, th, x, col) { return this.box(w, hyp(z1 - z0, y1 - y0), th, x, (y0 + y1) / 2, (z0 + z1) / 2, col, Math.atan2(z1 - z0, y1 - y0), 0, 0); };
/* a solid with eight corners: 0 to 3 round the bottom, 4 to 7 round the top above them. Every face is turned to look outward. */
Acc.prototype.hexa = function (c, col) {
  const F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], cen = [0, 0, 0], P = []; for (const q of c) for (let i = 0; i < 3; i++) cen[i] += q[i] / 8;
  const tri = (a, b, d) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const out = nx * ((a[0] + b[0] + d[0]) / 3 - cen[0]) + ny * ((a[1] + b[1] + d[1]) / 3 - cen[1]) + nz * ((a[2] + b[2] + d[2]) / 3 - cen[2]); if (out < 0) P.push(...a, ...d, ...b); else P.push(...a, ...b, ...d); };
  if (!Array.isArray(col)) { for (const f of F) { tri(c[f[0]], c[f[1]], c[f[2]]); tri(c[f[0]], c[f[2]], c[f[3]]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return this.add(g, null, col); }
  /* weathered paint: each face is cut into panels about a hand wide, and a whole panel is paint, primer or rust (so a big flat face is never one colour, nor split corner to corner) */
  const SUB = .13, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const f of F) { const A = c[f[0]], B = c[f[1]], C = c[f[2]], D = c[f[3]], nu = clamp(Math.round(Math.max(dist(A, B), dist(D, C)) / SUB), 1, 12), nv = clamp(Math.round(Math.max(dist(B, C), dist(A, D)) / SUB), 1, 12);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const pt = (u, v) => lerp(lerp(A, B, u), lerp(D, C, u), v), q0 = pt(i / nu, j / nv), q1 = pt((i + 1) / nu, j / nv), q2 = pt((i + 1) / nu, (j + 1) / nv), q3 = pt(i / nu, (j + 1) / nv); P.length = 0; tri(q0, q1, q2); tri(q0, q2, q3);
      const h = hash3(Math.round((q0[0] + q2[0]) * 40), Math.round((q0[1] + q2[1]) * 40), Math.round((q0[2] + q2[2]) * 40)), key = h < col[1] ? (h < col[1] * .4 ? 'rust' : h < col[1] * .7 ? 'rust2' : 'primer') : col[0];
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P.slice(), 3)); this.add(g, null, key); } }
  return this;
};
/* the four walls of an open bin: outside bw x bd at y0, tw x td at y1, th thick, its middle at (x, z) */
Acc.prototype.bin = function (y0, y1, bw, bd, tw, td, th, x, z, col) {
  const loop = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], o0 = loop(bw, bd), o1 = loop(tw, td), i0 = loop(bw - 2 * th, bd - 2 * th), i1 = loop(tw - 2 * th, td - 2 * th), P = (q, y) => [x + q[0], y, z + q[1]];
  for (let s = 0; s < 4; s++) { const t = (s + 1) % 4; this.hexa([P(o0[s], y0), P(o0[t], y0), P(i0[t], y0), P(i0[s], y0), P(o1[s], y1), P(o1[t], y1), P(i1[t], y1), P(i1[s], y1)], col); }
  return this;
};
Acc.prototype.mesh = function (name) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); G.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); G.computeVertexNormals(); const me = new T.Mesh(G, MAT); me.name = name; me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; return me; };
const part = (name, f) => { const a = new Acc(); f(a); return a.mesh(name); };
const group = (name, parent) => { const g = new T.Group(); g.name = name; if (parent) parent.add(g); return g; };
const bolts = (a, pts, s) => { for (const p of pts) a.box(s || .028, s || .028, s || .028, p[0], p[1], p[2], 'steel'); };
const lw = (o, x, y, z) => o.localToWorld(new T.Vector3(x, y, z));
const cream = ['cream', .2];

/* ---------------- the hopper (atlas sheet 05): an open bin, wider at the top, on four legs ---------------- */
const HOP = { floor: .1, top: .6, bw: .6, bd: .5, tw: 1.0, td: .8 };
function buildHopper(parent, onDeck) {
  const g = group('road_hopper', parent);
  g.add(part('road_hopper_bin', a => {
    a.bin(HOP.floor, HOP.top, HOP.bw, HOP.bd, HOP.tw, HOP.td, .03, 0, 0, cream); a.box(HOP.bw, .03, HOP.bd, 0, HOP.floor + .005, 0, 'rust2');
    a.bin(.3, .37, .77, .627, .826, .669, .012, 0, 0, 'blue');                                                    /* a painted band */
    a.bin(HOP.top - .01, HOP.top + .035, HOP.tw + .03, HOP.td + .03, HOP.tw + .03, HOP.td + .03, .05, 0, 0, c => (Math.abs(c.x) > .28 && Math.abs(c.z) > .18) ? (Math.round((Math.abs(c.x) + Math.abs(c.z)) * 14) % 2 ? 'yellow' : 'iron') : 'rust');   /* the rim, hazard corners */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { a.box(.05, .11, .05, sx * .25, .055, sz * .2, 'iron'); a.box(.11, .016, .11, sx * .25, .008, sz * .2, 'steel'); bolts(a, [[sx * .29, .02, sz * .2], [sx * .25, .02, sz * .24]], .022); a.span([sx * .25, .1, sz * .2], [sx * .37, .34, sz * .3], .035, .035, 'iron'); }   /* legs, foot plates, bolts, a brace up each corner */
    if (onDeck) { a.span([0, .16, -.26], [0, -.3, -.37], .2, .12, 'iron'); a.box(.24, .03, .03, 0, .2, -.31, 'rust'); } else a.box(.2, .1, .1, 0, .12, -.28, 'iron');   /* the spout at the back: long (down into the spreader's funnel) on the deck, a stub on a trailer */
  }));
  g.userData.gate = part('road_hopper_gate', a => { a.box(.26, .1, .016, 0, 0, 0, 'yellow'); a.box(.03, .16, .03, .15, .05, 0, 'iron'); }); g.userData.gate.position.set(0, .17, -.345); g.userData.gate.rotation.x = -.24; g.add(g.userData.gate);
  if (onDeck) g.add(part('road_hopper_frame', a => {   /* the subframe on the roller's back deck: two rails forward along the deck, two cross members under the feet, two struts down to the tail */
    for (const sx of [-1, 1]) { a.box(.05, .05, .72, sx * .1, -.025, .06, 'iron'); a.span([sx * .25, -.03, -.22], [sx * .25, -.4, -.03], .045, .045, 'iron'); a.box(.1, .1, .02, sx * .25, -.4, -.02, 'steel'); bolts(a, [[sx * .25, -.37, -.035], [sx * .25, -.43, -.035], [sx * .1, .005, .38], [sx * .1, .005, .2]], .024); }
    for (const z of [-.2, .2]) a.box(.62, .04, .07, 0, -.022, z, 'rust');
  }));
  return g;
}
/* where chip n lies in a hopper (its own metres): layers from the floor up, each a grid a little smaller than the bin at that height */
const HSLOT = [];
function hopperSlot(n) {
  if (!HSLOT.length) { for (let L = 0; HSLOT.length < MD.HOPPER_KG * CHIPS_PER_KG && L < 12; L++) { const y = HOP.floor + .05 + L * .05, f = (y - HOP.floor) / (HOP.top - HOP.floor), hx = HOP.bw / 2 + f * (HOP.tw - HOP.bw) / 2 - .07, hz = HOP.bd / 2 + f * (HOP.td - HOP.bd) / 2 - .07, st = .082, row = [];
    for (let x = -hx; x <= hx + 1e-6; x += st) for (let z = -hz; z <= hz + 1e-6; z += st) row.push([x + (hash3(L, x * 100, z * 100) - .5) * .03, y + (hash3(z * 100, L, x * 100) - .5) * .02, z + (hash3(x * 100, z * 100, L) - .5) * .03]);
    row.sort((p, q) => hyp(p[0], p[2]) - hyp(q[0], q[2])); for (const r of row) HSLOT.push(r); } }
  return HSLOT[Math.min(n, HSLOT.length - 1)];
}

/* ---------------- the spreader (atlas sheet 05): a paddle drum between two end plates, behind the tail ---------------- */
function buildSpreader(parent, seatH) {
  const g = group('road_spreader', parent), ay = .19 - seatH, az = -.36; g.userData.axis = [0, ay, az];
  g.add(part('road_spreader_frame', a => {
    a.box(.34, .12, .03, 0, 0, -.015, 'iron'); bolts(a, [[.13, .035, -.035], [-.13, .035, -.035], [.13, -.035, -.035], [-.13, -.035, -.035]]);                 /* the plate bolted to the tail */
    for (const sx of [-1, 1]) { a.span([sx * .14, 0, -.03], [sx * .37, ay + .1, az + .04], .05, .05, cream); a.box(.03, .22, .24, sx * .385, ay + .03, az, 'yellow'); a.cyl(.04, .04, .02, 8, sx * .405, ay, az, 'iron', 'x'); }
    a.box(.74, .04, .05, 0, ay + .13, az + .1, cream); a.box(.74, .04, .05, 0, ay + .13, az - .1, cream); a.plate(az - .12, ay + .07, az - .12, ay + .14, .74, .02, 0, 'blue');
    a.bin(ay + .14, ay + .33, .2, .16, .36, .3, .02, 0, az, cream); a.bin(ay + .3, ay + .34, .37, .31, .37, .31, .025, 0, az, 'rust');                         /* the feed funnel under the hopper's spout */
  }));
  const d = g.userData.drum = part('road_spreader_drum', a => { a.cyl(.06, .06, .72, 8, 0, 0, 0, 'iron', 'x'); for (let i = 0; i < 6; i++) { const t = i * PI / 3; for (let k = 0; k < 6; k++) a.box(.07, .02, .075, -.3 + k * .12 + (i % 2) * .06, Math.sin(t) * .08, Math.cos(t) * .08, (i + k) % 2 ? 'rust' : 'steel', -t, 0, 0); } });
  d.position.set(0, ay, az); g.add(d); return g;
}

/* ---------------- the front blade and the edging rake: two arms on pivot plates, a tool across their ends ---------------- */
function pivots(a, half) { for (const sx of [-1, 1]) { a.box(.03, .2, .12, sx * half, 0, -.01, 'rust'); a.cyl(.07, .07, .04, 10, sx * (half + .01), 0, 0, 'iron', 'x'); bolts(a, [[sx * (half + .035), 0, 0], [sx * (half + .02), .075, -.03], [sx * (half + .02), -.075, -.03]]); } }
function buildBlade(parent, s) {
  const g = group('road_front_blade', parent), hT = .2, ty = hT - s.seatH, tz = s.reach, Wb = 1.25, steel = ['steel', .3];
  g.add(part('road_blade_pivots', a => pivots(a, s.half)));
  const L = g.userData.lift = group('road_blade_lift', g);
  L.add(part('road_blade_arms', a => { for (const sx of [-1, 1]) { a.span([sx * s.half, 0, 0], [sx * s.half, ty, tz - .07], .06, .09, cream); a.box(.07, .1, .12, sx * s.half, ty * .5, (tz - .07) * .5, 'blue', Math.atan2(-ty, tz - .07), 0, 0); } a.cyl(.04, .04, 2 * s.half + .1, 8, 0, ty, tz - .07, 'rust', 'x'); a.box(.14, .14, .08, 0, ty, tz - .04, 'iron'); }));
  const tl = g.userData.tilt = group('road_blade_tilt', L); tl.position.set(0, ty, tz);
  tl.add(part('road_blade', a => {
    a.plate(.14, -.2, .05, -.07, Wb, .028, 0, steel); a.plate(.05, -.075, .05, .1, Wb, .028, 0, steel); a.plate(.05, .095, .14, .22, Wb, .028, 0, steel);       /* the curved face: three flats */
    a.plate(.165, -.2, .13, -.13, Wb + .02, .02, 0, 'rust'); a.box(Wb + .02, .035, .05, 0, .228, .145, 'yellow');                                            /* the cutting edge; the top lip */
    for (const sx of [-1, 1]) { a.box(.03, .44, .15, sx * Wb / 2, .01, .1, 'yellow'); a.box(.05, .3, .05, sx * .32, .0, .02, cream); }
    a.cyl(.03, .03, .1, 8, 0, 0, .0, 'steel', 'z');
  }));
  return g;
}
function buildRake(parent, s) {
  const g = group('road_edging_rake', parent), hT = .3, ty = hT - s.seatH, tz = s.reach, Wr = Math.max(1.0, 2 * s.half + .12); if (s.dir < 0) g.rotation.y = PI;
  g.add(part('road_rake_pivots', a => pivots(a, s.half)));
  const L = g.userData.lift = group('road_rake_lift', g);
  L.add(part('road_rake', a => {
    for (const sx of [-1, 1]) { a.span([sx * s.half, 0, 0], [sx * s.half, ty, tz], .05, .07, cream); a.box(.09, .11, .11, sx * s.half, ty, tz, 'yellow'); }
    a.box(Wr, .08, .08, 0, ty, tz, cream); const n = 8; for (let i = 0; i < n; i++) { const x = -Wr / 2 + .06 + i * (Wr - .12) / (n - 1); a.plate(tz + .01, ty - .01, tz + .05, ty - .2, .04, .035, x, 'iron'); a.plate(tz + .05, ty - .2, tz + .13, ty - .3, .04, .03, x, 'rust2'); }
  }));
  return g;
}

/* ---------------- the tow hitch and the trailer (atlas sheet 04) ---------------- */
function buildHitch(parent) {
  const g = group('road_tow_hitch', parent);
  g.add(part('road_hitch', a => { a.box(.18, .1, .02, 0, 0, -.01, 'iron'); bolts(a, [[.065, .03, -.025], [-.065, .03, -.025], [.065, -.03, -.025], [-.065, -.03, -.025]], .022); a.box(.05, .05, .13, 0, 0, -.085, ['cream', .3]);
    a.box(.08, .012, .1, 0, .034, HITCH_Z + .01, 'yellow'); a.box(.08, .012, .1, 0, -.034, HITCH_Z + .01, 'yellow'); a.cyl(.012, .012, .14, 6, 0, .01, HITCH_Z, 'steel'); a.box(.036, .014, .036, 0, .085, HITCH_Z, 'red'); }));
  return g;
}
const TRL = { len: MD.FRAMES.trailer.hitchLen, eyeY: .3, bed: .4, rW: .22, track: .56 };
function buildTrailer(id) {
  const G = group('road_trailer', V.world), wood = c => (Math.round(c.x * 7) % 2 ? 'wood' : 'wood2');
  G.add(part('road_trailer_body', a => {
    a.cyl(.025, .025, 1.14, 6, 0, TRL.rW, 0, 'iron', 'x'); for (const sx of [-1, 1]) { a.box(.05, .06, 1.24, sx * .3, .33, 0, 'iron'); a.box(.07, .09, .12, sx * .3, .27, 0, 'rust'); a.box(.15, .02, .46, sx * TRL.track, .48, 0, cream); a.box(.02, .08, .02, sx * .5, .44, .2, 'iron'); a.box(.02, .08, .02, sx * .5, .44, -.2, 'iron'); }
    a.box(.92, .035, 1.22, 0, TRL.bed - .018, 0, wood);                                                                                                       /* the bed: planks */
    for (const sx of [-1, 1]) { a.box(.03, .16, 1.22, sx * .46, TRL.bed + .08, 0, cream); for (const sz of [-1, 1]) a.box(.045, .2, .045, sx * .46, TRL.bed + .09, sz * .61, 'rust'); }
    for (const sz of [-1, 1]) a.box(.92, .16, .03, 0, TRL.bed + .08, sz * .61, sz > 0 ? 'blue' : cream);
    for (const sx of [-1, 1]) a.span([sx * .3, .33, .6], [0, TRL.eyeY, 1.3], .05, .05, cream); a.box(.05, .05, .16, 0, TRL.eyeY, 1.36, 'iron'); a.box(.075, .022, .1, 0, TRL.eyeY, TRL.len - .02, 'steel'); a.box(.09, .03, .03, 0, TRL.eyeY, 1.28, 'yellow');   /* the A-frame drawbar and its eye */
  }));
  const wheels = [-1, 1].map(sx => { const w = part('road_trailer_wheel', a => { a.cyl(TRL.rW, TRL.rW, .1, LOW ? 10 : 14, 0, 0, 0, 'rubber', 'x'); a.cyl(.1, .1, .115, 8, 0, 0, 0, 'rust', 'x'); a.box(.118, .3, .04, 0, 0, 0, 'cream'); a.box(.118, .04, .3, 0, 0, 0, 'cream'); }); w.position.set(sx * TRL.track, TRL.rW, 0); G.add(w); return w; });
  const stand = part('road_trailer_stand', a => { a.box(.03, TRL.eyeY, .03, 0, TRL.eyeY / 2, 1.2, 'iron'); a.box(.09, .015, .09, 0, .008, 1.2, 'steel'); }); G.add(stand);
  const bed = group('road_trailer_bed', G); bed.position.set(0, TRL.bed, -.05);
  return TR[id] = { id, G, wheels, stand, bed, pose: { x: 0, z: 0, yaw: 0, spin: 0 }, robot: null, placed: false };
}
function placeTrailer(t) {
  const K0 = t.pose, s = Math.sin(K0.yaw), c = Math.cos(K0.yaw), hl = H(K0.x - TRL.track * c, K0.z + TRL.track * s), hr = H(K0.x + TRL.track * c, K0.z - TRL.track * s), y0 = (hl + hr) / 2;
  let frontY = H(K0.x + s * 1.2, K0.z + c * 1.2) + TRL.eyeY, at = 1.2; if (t.robot) { const e = hitchPoint(t.robot); if (e) { frontY = e.y; at = TRL.len; } }
  t.G.position.set(K0.x, y0, K0.z); t.G.rotation.order = 'YXZ'; t.G.rotation.set(-Math.atan2(frontY - (y0 + TRL.eyeY), at), K0.yaw, Math.atan2(hr - hl, 2 * TRL.track)); for (const w of t.wheels) w.rotation.x = K0.spin; t.stand.visible = !t.robot; t.G.updateMatrixWorld(true);
}
const hitchUnit = kind => U.find(u => u.unit === kind && u.part === 'tow_hitch');
function hitchPoint(kind) { const u = hitchUnit(kind); if (!u) return null; u.grp.updateWorldMatrix(true, false); return lw(u.grp, 0, 0, HITCH_Z); }
/* the trailer is PULLED: its axle is drawn straight toward the hitch pin until the eye is on the pin again. It can only move along the line from its axle to the pin, so it cannot slide sideways. */
function towFollow(t) {
  const K0 = t.pose, e = hitchPoint(t.robot); if (!e) return; const dx = e.x - K0.x, dz = e.z - K0.z, D = hyp(dx, dz), Lh = TRL.len * Math.cos(t.G.rotation.x); if (D < 1e-4) return;
  const nx = e.x - dx / D * Lh, nz = e.z - dz / D * Lh, mx = nx - K0.x, mz = nz - K0.z, s0 = Math.sin(K0.yaw), c0 = Math.cos(K0.yaw), along = mx * s0 + mz * c0, side = mx * c0 - mz * s0;
  if (t.placed) V.slip = Math.max(V.slip, Math.abs(side)); K0.x = nx; K0.z = nz; K0.yaw = Math.atan2(dx, dz); K0.spin += along / TRL.rW; t.placed = true;
}
function standBehind(t, kind) { const rb = RB[kind], e = hitchPoint(kind); if (!rb || !e) return; const yaw = rb.B.yaw; t.pose.yaw = yaw; t.pose.x = e.x - Math.sin(yaw) * TRL.len; t.pose.z = e.z - Math.cos(yaw) * TRL.len; }
const eyeGap = t => { const e = hitchPoint(t.robot); if (!e) return null; t.G.updateMatrixWorld(true); return lw(t.G, 0, TRL.eyeY, TRL.len).distanceTo(e); };

/* ---------------- fitting (the model decides; this builds what it allows) ---------------- */
const SEATX = { roller: { nose: { half: .55, reach: .95 }, tail: { half: .2, reach: .5 }, tow: { half: .2, reach: .5 } }, family: { nose: { half: .3, reach: .35 }, tail: { half: .2, reach: .3 }, tow: { half: .2, reach: .3 } } };
function build(unitId, mountId, partId) {
  const u = W.units[unitId]; let grp = null, o = { unit: unitId, mount: mountId, part: partId };
  if (u.kind === 'trailer') { const t = TR[unitId]; if (!t) return null; if (partId === 'hopper') grp = buildHopper(t.bed, false); o.seat = [0, 0, 0]; o.host = t.bed; }
  else {
    const rb = RB[u.kind], m = MD.mountOf(u.kind, mountId), x = (SEATX[u.kind] || {})[mountId] || {}; if (!rb || !rb.node || !m || !m.seat) { V.notes.push(MD.PARTS[partId].name + ' on the ' + MD.FRAMES[u.kind].name + ' (' + mountId + '): allowed by the rule, not drawn'); return null; }
    const host = group('road_seat_' + mountId, rb.par); host.position.set(m.seat[0], m.seat[1], m.seat[2]); host.scale.setScalar(1 / rb.k); o.seat = m.seat; o.host = host;   /* the seat: at the mount, in the robot's own units; inside it everything is in metres */
    const s = { seatH: m.seat[1] * rb.k, half: x.half || .2, reach: x.reach || .3, dir: m.at === 'rear' ? -1 : 1 };
    if (partId === 'hopper') { grp = buildHopper(host, true);
      if (u.kind === 'family') grp.add(part('road_hopper_bracket', a => {   /* the collector (owner's drawing 01-Collector): a rear bracket takes the hopper's weight down to the chassis socket */
        for (const sx of [-1, 1]) { for (const sz of [-1, 1]) a.box(.05, .56, .05, sx * .25, -.27, sz * .2, 'iron'); a.span([sx * .25, .02, -.2], [sx * .25, -.5, .5], .06, .05, 'yellow'); a.span([sx * .25, .02, .2], [sx * .25, -.5, .5], .05, .04, 'rust'); a.box(.03, .16, .2, sx * .27, -.5, .5, 'yellow'); bolts(a, [[sx * .29, -.46, .44], [sx * .29, -.46, .56], [sx * .29, -.54, .44], [sx * .29, -.54, .56]], .024); }
        a.box(.56, .04, .05, 0, -.5, -.2, 'iron'); a.box(.56, .04, .05, 0, -.5, .2, 'iron'); })); }
    else if (partId === 'spreader') grp = buildSpreader(host, s.seatH); else if (partId === 'front_blade') grp = buildBlade(host, s); else if (partId === 'edging_rake') grp = buildRake(host, s); else if (partId === 'tow_hitch') grp = buildHitch(host);
  }
  if (!grp) return null; o.grp = grp; U.push(o); return o;
}
function fitOn(unitId, mountId, partId) { const r = MD.fit(W, unitId, mountId, partId); if (r.ok) { try { build(unitId, mountId, partId); } catch (e) { ERR('build', e); } } return r; }
function drop(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (g.parent) g.parent.remove(g); }
function unfitOn(unitId, mountId) { const r = MD.unfit(W, unitId, mountId); if (!r.ok) return r; const i = U.findIndex(u => u.unit === unitId && u.mount === mountId); if (i >= 0) { const u = U[i]; U.splice(i, 1); drop(u.host && /^road_seat_/.test(u.host.name) ? u.host : u.grp); } return r; }
function trailerFor(kind) { const tid = kind + '_trailer'; MD.addTrailer(W, tid); const t = TR[tid] || buildTrailer(tid); return t; }
function hitchOn(kind) { const t = trailerFor(kind), r = MD.hitchTrailer(W, kind, t.id); if (r.ok) { if (!t.placed) standBehind(t, kind); t.robot = kind; placeTrailer(t); } return r; }
/* a flag's list, by the model's own order and rules (hitches, then trailers, then the rest; a hopper refused on the robot rides on its trailer) */
function applyFlag(list) {
  const order = list.filter(f => f.part === 'tow_hitch').concat(list.filter(f => f.part === 'trailer'), list.filter(f => f.part !== 'tow_hitch' && f.part !== 'trailer'));
  for (const f of order) { if (!RB[f.kind]) { V.results.push({ kind: f.kind, part: f.part, ok: false, why: 'no_robot', text: 'there is no ' + MD.FRAMES[f.kind].name + ' on this page' }); continue; } MD.addRobot(W, f.kind, f.kind); let r;
    if (f.part === 'trailer') { r = MD.canHitch(W, f.kind, (MD.addTrailer(W, f.kind + '_trailer'), f.kind + '_trailer')); if (r.ok) { r = hitchOn(f.kind); r = Object.assign({ on: f.kind + '_trailer', mount: 'towed' }, r); } else delete W.units[f.kind + '_trailer']; }
    else { r = { ok: false }; for (const m of MD.mountsFor(f.kind, f.part)) if (MD.canFit(W, f.kind, m, f.part).ok) { fitOn(f.kind, m, f.part); r = { ok: true, on: f.kind, mount: m }; break; }
      if (!r.ok) { r = MD.place(W, f.kind, f.part);   /* refused on every mount: the model gives its plainest reason (and changes nothing) */ const tid = W.units[f.kind].tows; if (MD.PARTS[f.part].towable && tid && MD.canFit(W, tid, 'bed', f.part).ok) { fitOn(tid, 'bed', f.part); r = { ok: true, on: tid, mount: 'bed', refusedOnRobot: r.text }; } } }
    V.results.push(Object.assign({ kind: f.kind, part: f.part }, r)); }
}
function poseParts(dt) {
  if (dt > 0) MD.stepJoints(W, dt);
  for (const u of U) { const q = MD.instOf(W, u.unit, u.part); if (!q) continue; const d = u.grp.userData;
    if (u.part === 'front_blade') { d.lift.rotation.x = -q.j.lift.x; d.tilt.rotation.z = q.j.tilt.x; } else if (u.part === 'edging_rake') d.lift.rotation.x = -q.j.lift.x; else if (u.part === 'hopper') d.gate.position.y = .17 + q.j.gate.x * .07; }
}

/* ---------------- the robots ---------------- */
function bind(rt, sim) {
  let waiting = 0; for (const kind of (LAY ? ['roller', 'family', 'crab'] : ['roller', 'family'])) { const ri = sim.robots.findIndex(r => r.kind === kind); if (RB[kind]) RB[kind].gone = ri < 0; if (ri < 0) continue; const node = rt.node(ri); if (!node) { waiting++; continue; } let rb = RB[kind];
    /* THE DEVICE FAULT OF 5 DECEMBER (found by changing the quality in the middle of the demo): on a real device the page's automatic quality step (autoQ, 3 to 10 s after the start; never under
       a test browser) REBUILDS THE SCENE, so every robot gets a new node. The demo then lost its drawn parts, a step threw on the missing hopper every frame and the demo stood still with stone
       in the scoop. Now, in the demo, a robot's new node takes over everything that was fitted: the model is not touched (the stone count stays), each part is drawn again on the new node. */
    if ((DEMO && !HOLD || LAY) && rb && rb.node !== node) { const par = node.children[0] && /^collector/.test(node.children[0].name) ? node.children[0] : node, wheel = node.getObjectByName('wheel_big'), a = node.getObjectByName('shell_l'), b = node.getObjectByName('shell_r');
      Object.assign(rb, { ri, node, par, wheel, wheel0: wheel ? wheel.rotation.x : 0, sh: a && b ? { a, b, za: a.rotation.z, zb: b.rotation.z } : null }); if (V.ready && DEMO) seat(rb, sim); else measure(rb);
      for (const u of U.filter(x => x.unit === kind)) { const og = u.grp, oh = u.host, n0 = U.length; let o2 = null; try { o2 = build(kind, u.mount, u.part); } catch (e) { ERR('rebuild', e); } if (U.length > n0) U.length = n0; if (o2) { u.grp = o2.grp; u.host = o2.host; u.seat = o2.seat; } try { if (og) drop(og); if (oh && oh !== (o2 && o2.host) && oh.parent) oh.parent.remove(oh); } catch (e) { /* the old scene is gone */ } }
      V.rebound = (V.rebound || 0) + 1; V.snap = true; continue; }
    if (!rb || rb.node !== node) { if (W.units[kind] && W.units[kind].tows) { const t = TR[W.units[kind].tows]; MD.unhitch(W, kind); if (t) t.robot = null; } for (let i = U.length - 1; i >= 0; i--) if (U[i].unit === kind) { MD.unfit(W, kind, U[i].mount); U.splice(i, 1); }
      const par = node.children[0] && /^collector/.test(node.children[0].name) ? node.children[0] : node, wheel = node.getObjectByName('wheel_big'), a = node.getObjectByName('shell_l'), b = node.getObjectByName('shell_r');
      rb = RB[kind] = Object.assign(rb || { x: 0, z: 0, yaw: 0, v: 0, spin: 0, lean: 0, seated: false }, { kind, ri, node, par, k: 1, B: { x: 0, y: 0, z: 0, yaw: 0, k: 1 }, wheel, wheel0: wheel ? wheel.rotation.x : 0, sh: a && b ? { a, b, za: a.rotation.z, zb: b.rotation.z } : null }); rb.fresh = true; }
    measure(rb); MD.addRobot(W, kind, kind); }
  return waiting;   /* robots of the level whose model is not drawn yet */
}
function measure(rb) { rb.node.updateMatrixWorld(true); const e = rb.par.matrixWorld.elements, B = rb.B; B.k = rb.k = hyp(e[0], e[1], e[2]); B.x = e[12]; B.y = e[13]; B.z = e[14]; B.yaw = rb.node.rotation.y; }
/* the demo seats a robot itself, after the camp has drawn it: on the ground at (x, z), tilted to the slope along its length, its drum turned by the distance it has rolled */
function seat(rb, sim) {
  const n = rb.node, sr = sim.robots[rb.ri], x = rb.x, z = rb.z, fx = Math.sin(rb.yaw), fz = Math.cos(rb.yaw), hf = H(x + fx * .9, z + fz * .9), hb = H(x - fx * .9, z - fz * .9), hc = H(x, z);
  if (sr) { sr.x = x; sr.z = z; sr.yaw = rb.yaw; }
  const p = new T.Vector3(x, Math.max(hc, (hf + hb) / 2) + .02, z); if (n.parent) { n.parent.updateMatrixWorld(true); n.parent.worldToLocal(p); }
  n.rotation.order = 'YXZ'; n.position.copy(p); n.rotation.set(-Math.atan2(hf - hb, 1.8), rb.yaw, 0); n.visible = true; if (rb.wheel) rb.wheel.rotation.x = rb.wheel0 + rb.spin; measure(rb);
}
/* drive a signed distance along a line or an arc (curv = 1 / radius; positive turns the heading from +z toward +x): returns the distance moved this step */
function drive(rb, dt, vmax, acc) {
  if (!rb.rem) { rb.v = 0; return 0; } const sg = Math.sign(rb.rem), vt = Math.min(vmax, Math.sqrt(2 * acc * .8 * Math.abs(rb.rem)) + .04); rb.v = toward(Math.abs(rb.v), vt, acc * dt) * sg;
  let ds = rb.v * dt; if (Math.abs(ds) >= Math.abs(rb.rem)) { ds = rb.rem; rb.v = 0; } rb.rem -= ds; rb.yaw = wrap(rb.yaw + (rb.curv || 0) * ds); rb.x += Math.sin(rb.yaw) * ds; rb.z += Math.cos(rb.yaw) * ds; rb.spin += ds / (rb.kind === 'roller' ? R_DRUM : .3); return ds;
}

/* ---------------- the small stones: one instanced mesh; each chip is always somewhere ---------------- */
const CH = { mesh: null, list: [], ribbon: null, segs: [], dirty: true };
const _m = { m: null, q: null, e: null, s: null, p: null, c: null };
function buildChips(n) {
  const geo = new T.IcosahedronGeometry(.5, 0), mat = new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: .95, metalness: 0 }); const me = CH.mesh = new T.InstancedMesh(geo, mat, n); me.name = 'road_chips'; me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; V.world.add(me);
  _m.m = new T.Matrix4(); _m.q = new T.Quaternion(); _m.e = new T.Euler(); _m.s = new T.Vector3(); _m.p = new T.Vector3(); _m.c = new T.Color();
  const cols = [0x9c9a92, 0x8a8880, 0xb3ada0, 0x7d7b78, 0xa59d8c, 0xc2bcae];
  for (let i = 0; i < n; i++) { const r = k => hash3(i, k, 77), c = { i, st: 'pile', p: new T.Vector3(), rot: [r(1) * 6, r(2) * 6, r(3) * 6], sc: [.075 + r(4) * .04, .05 + r(5) * .025, .065 + r(6) * .035], vy: 0, slot: 0, host: null, drop: -1, flat: 0 }; CH.list.push(c); me.setColorAt(i, _m.c.setHex(cols[i % cols.length]).convertSRGBToLinear()); }
  /* the strip's bed of fines under the chips: one thin slab for each drop */
  const rb = CH.ribbon = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, metalness: 0 }), 80); rb.name = 'road_strip'; rb.receiveShadow = true; rb.frustumCulled = false; V.world.add(rb);
  for (let i = 0; i < 80; i++) rb.setColorAt(i, _m.c.setHex(0xb0a48c).convertSRGBToLinear()); rb.count = 0;   /* colours first: this three sizes the colour buffer by the count */
}
/* the pile: a low mound, laid from the bottom layer up */
function pileSlots(n, cx, cz) {
  const out = [], k = Math.max(.3, Math.sqrt(n / (PILE_KG * CHIPS_PER_KG))), rad = [.38 * k, .3 * k, .21 * k, .13 * k, .06 * k]; let need = n;
  rad.forEach((R, L) => { const row = []; for (let x = -R; x <= R; x += .082) for (let z = -R; z <= R; z += .082) if (hyp(x, z) <= R) row.push([x + (hash3(L, x * 99, z * 99) - .5) * .04, z + (hash3(z * 99, L, x * 99) - .5) * .04]); row.sort((a, b) => hyp(a[0], a[1]) - hyp(b[0], b[1]));
    for (const r of row.slice(0, need)) out.push(new T.Vector3(cx + r[0], H(cx + r[0], cz + r[1]) + .03 + L * .052, cz + r[1])); need = n - out.length; });
  while (out.length < n) { const i = out.length, a = hash3(i, 3, 1) * 6.283, r = (.4 + hash3(i, 1, 3) * .1) * k, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; out.push(new T.Vector3(x, H(x, z) + .03, z)); }   /* the few that do not fit lie round its foot */
  return out;
}
/* what is left of the pile settles into a smaller mound: each chip goes to the nearest free place of it, the inner ones first (a pile slumps when it is dug) */
function relayPile(now) { const P = DM.pile, rem = CH.list.filter(c => c.st === 'pile').sort((a, b) => (a.p.y - b.p.y) || (hyp(a.p.x - P.x, a.p.z - P.z) - hyp(b.p.x - P.x, b.p.z - P.z))), sl = pileSlots(rem.length, P.x, P.z).sort((a, b) => (a.y - b.y) || (hyp(a.x - P.x, a.z - P.z) - hyp(b.x - P.x, b.z - P.z))); rem.forEach((c, i) => { if (now) { c.p.copy(sl[i]); c.pt = null; } else c.pt = sl[i]; }); CH.dirty = true; }
function chipMatrix(c) { const f = c.flat; _m.e.set(c.rot[0] * (1 - f), c.rot[1], c.rot[2] * (1 - f)); _m.q.setFromEuler(_m.e); _m.s.set(c.sc[0] * (1 + .3 * f), c.sc[1] * (1 - .55 * f), c.sc[2] * (1 + .3 * f)); CH.mesh.setMatrixAt(c.i, _m.m.compose(c.p, _m.q, _m.s)); }
function chipsFrame(dt) {
  if (!CH.mesh) return; const D = DM;
  for (const c of CH.list) {
    if (c.st === 'held') { if (D.bucket) c.p.copy(D.bucket.localToWorld(_m.p.set(c.hx, c.hy, c.hz))); }
    else if (c.st === 'fall') { const g = lw(c.host.grp, c.sl[0], c.sl[1], c.sl[2]); c.vy -= 9.8 * dt; c.p.x += (g.x - c.p.x) * Math.min(1, dt * 8); c.p.z += (g.z - c.p.z) * Math.min(1, dt * 8); c.p.y += c.vy * dt; if (c.p.y <= g.y) { c.st = 'hopper'; c.p.copy(g); } }
    else if (c.st === 'hopper') c.p.copy(lw(c.host.grp, c.sl[0], c.sl[1], c.sl[2]));
    else if (c.st === 'drop') { c.vy -= 9.8 * dt; c.p.y += c.vy * dt; if (c.p.y <= c.gy) { c.p.y = c.gy; c.st = 'loose'; } }
    else if (c.st === 'packed' && c.flat < 1) { c.flat = Math.min(1, c.flat + dt * 6); c.p.y = c.gy - .03 * c.flat; }
    else if (c.st === 'pile' && c.pt) { c.p.lerp(c.pt, Math.min(1, dt * 4)); if (c.p.distanceTo(c.pt) < .004) { c.p.copy(c.pt); c.pt = null; } }
    else if (!CH.dirty) continue;
    chipMatrix(c);
  }
  CH.dirty = false; CH.mesh.instanceMatrix.needsUpdate = true;
  for (const s of CH.segs) if (s.packed && s.flat < 1) { s.flat = Math.min(1, s.flat + dt * 6); segMatrix(s); }
}
function segMatrix(s) { const f = s.flat; _m.e.set(0, s.yaw, 0); _m.q.setFromEuler(_m.e); _m.s.set(STRIP_W * (1 + .12 * f), .035 * (1 - .6 * f), s.len); CH.ribbon.setMatrixAt(s.i, _m.m.compose(_m.p.set(s.x, s.y + .017 * (1 - .6 * f), s.z), _m.q, _m.s)); CH.ribbon.setColorAt(s.i, _m.c.setHex(f > .5 ? 0x978c78 : 0xb0a48c).convertSRGBToLinear()); CH.ribbon.instanceMatrix.needsUpdate = true; if (CH.ribbon.instanceColor) CH.ribbon.instanceColor.needsUpdate = true; }
const chipCount = () => { const o = { pile: 0, held: 0, fall: 0, hopper: 0, drop: 0, loose: 0, packed: 0 }; for (const c of CH.list) o[c.st]++; return o; };

/* ---------------- the demo: the boom and its clam bucket (the cart demo's boom, cart.js) ---------------- */
const DM = { site: null, i: -1, st: null, boom: null, tool: null, hand: null, handT: null, wrist: null, f: 1, fT: 1, curl: 0, curlT: 0, cov: 0, pile: null, spare: null, cam: null, pts: null, az: 2.2, lastDrop: null };
const BK = { MOUNT: [0, .33, -.1], L1: .42 * 2.08, L2: .42 * 2.08, L2X: .95 * 2.08, WRIST_V: 2.0, DROP: .12 };
function buildBoom() {
  const g = group('road_demo_boom', V.world), mk = f => { const m = part('road_demo_boom_part', f); g.add(m); return m; }, u = g.userData;
  u.base = mk(a => { a.cyl(.1, .13, .1, 10, 0, -.06, 0, 'iron'); a.cyl(.085, .085, .09, 10, 0, .01, 0, 'rust'); }); u.l1 = mk(a => { a.box(.12, .11, 1, 0, 0, .5, ['cream', .22]); a.box(.128, .118, .14, 0, 0, .3, 'blue'); }); u.el = mk(a => { a.cyl(.07, .07, .14, 10, 0, 0, 0, 'rust', 'x'); });
  u.l2 = mk(a => { a.box(.1, .095, 1, 0, 0, .5, ['cream', .22]); a.box(.108, .103, .1, 0, 0, .93, 'yellow'); }); u.rod = mk(a => { a.box(.06, .058, 1, 0, 0, .5, 'steel'); }); u.wr = mk(a => { a.cyl(.05, .05, .07, 8, 0, .02, 0, 'iron'); });
  /* the SCOOP (atlas sheet 03, Soil Scoop): a bucket on the wrist socket. It pivots on a pin at the wrist (curl): open face forward to dig, upright to carry, turned over to tip */
  const t = DM.tool = group('road_demo_scoop', V.world); t.add(part('road_demo_scoop_head', a => { a.cyl(.05, .055, .05, 8, 0, .03, 0, 'rust'); a.cyl(.06, .06, .014, 8, 0, .06, 0, 'yellow'); a.cyl(.022, .022, .5, 6, 0, 0, 0, 'steel', 'x'); }));
  const bk = DM.bucket = group('road_demo_scoop_bucket', t); bk.add(part('road_demo_scoop_shell', a => {
    a.box(.44, .022, .32, 0, -.34, .03, 'iron'); a.box(.44, .2, .022, 0, -.24, -.13, ['cream', .25]); for (const sx of [-1, 1]) { a.box(.022, .2, .32, sx * .21, -.24, .03, ['cream', .25]); a.span([sx * .225, -.16, -.04], [sx * .225, 0, 0], .05, .02, 'rust'); a.box(.03, .05, .05, sx * .225, 0, 0, 'iron'); }
    a.box(.44, .05, .022, 0, -.325, .19, 'yellow'); for (let k = -2; k <= 2; k++) a.box(.04, .02, .07, k * .09, -.34, .225, 'steel'); a.box(.46, .03, .03, 0, -.14, -.13, 'blue'); }));
  DM.boom = g; DM.hand = new T.Vector3(); DM.handT = new T.Vector3(); DM.wrist = new T.Vector3();
}
function span(m, A, B) { m.position.copy(A); const d = B.distanceTo(A); if (d < 1e-5) { m.visible = false; return; } m.visible = true; m.lookAt(B); m.scale.z = d; }
function poseBoom(dt) {
  const R = DM.host || RB.roller, node = R.node, u = DM.boom.userData, D = DM, BM = DM.mount || BK.MOUNT; node.updateMatrixWorld(true);   /* (the first real road puts the boom on its loader: DM.host, DM.mount) */
  D.f = toward(D.f, D.fT, dt * 1.6); D.cov = toward(D.cov, D.fT < 1 || D.f < .98 ? 1 : 0, dt * 3); D.curl = toward(D.curl, D.curlT, dt * 3.4); if (R.sh) { R.sh.a.rotation.z = R.sh.za + D.cov; R.sh.b.rotation.z = R.sh.zb - D.cov; }
  const dh = D.handT.clone().sub(D.hand), dl = dh.length(), sv = BK.WRIST_V * dt; if (dl <= sv) D.hand.copy(D.handT); else D.hand.addScaledVector(dh, sv / dl);
  const M = lw(node, BM[0], BM[1], BM[2]), L1 = BK.L1, dx = D.hand.x - M.x, dz = D.hand.z - M.z, r = hyp(dx, dz), dy = D.hand.y - M.y; let d = hyp(r, dy);
  const L2 = clamp(Math.max(BK.L2, d - .5 * L1), BK.L2, BK.L2X); if (d > L1 + L2 - .01) d = L1 + L2 - .01;
  const psi = Math.atan2(dx, dz), a1 = Math.atan2(dy, r) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), ex = Math.cos(a1) * L1, ey = Math.sin(a1) * L1, sc = d / Math.max(1e-6, hyp(r, dy)), b1 = Math.atan2(dy * sc - ey, r * sc - ex);
  const f = D.f, fs = f * f * (3 - 2 * f), psiF = node.rotation.y + PI, P = psi + wrap(psiF - psi) * fs, A = a1 + (.05 - a1) * fs, Bq = b1 + (PI - .1 - b1) * fs, LL = L2 + (BK.L2 - L2) * fs, hx = Math.sin(P), hz = Math.cos(P);
  const E = new T.Vector3(M.x + hx * Math.cos(A) * L1, M.y + Math.sin(A) * L1, M.z + hz * Math.cos(A) * L1), Wp = new T.Vector3(E.x + hx * Math.cos(Bq) * LL, E.y + Math.sin(Bq) * LL, E.z + hz * Math.cos(Bq) * LL);
  D.wrist.copy(Wp); D.P = P; u.base.position.copy(M); u.base.rotation.y = P; span(u.l1, M, E); u.el.position.copy(E); u.el.rotation.set(0, P, 0); const dirF = Wp.clone().sub(E).normalize(); span(u.l2, E, E.clone().addScaledVector(dirF, BK.L2)); span(u.rod, E.clone().addScaledVector(dirF, BK.L2 * .5), Wp); u.wr.position.copy(Wp);
  D.tool.visible = f < .93; D.tool.position.copy(Wp); D.tool.rotation.set(0, P, 0); D.bucket.rotation.x = D.curl; D.tool.updateMatrixWorld(true);
}
const handAt = (p, up) => DM.handT.set(p.x, p.y + (up || 0), p.z), handThere = () => DM.hand.distanceTo(DM.handT) < .015;

/* ---------------- the demo: site, steps ---------------- */
function demoSite(sim, scene, s) {
  /* open, dry, gentle ground near the bays with nothing tall near (mounts.js's way of finding room, with room for a 6 m run and a corner) */
  const bay = sim.YP && sim.YP.bays ? sim.YP.bays[s.bay || 0] : null, bx = bay ? bay.x : s.x, bz = bay ? bay.z : s.z, obs = [], low = [], v = new T.Vector3(), m4 = new T.Matrix4(), sc = new T.Vector3(), q = new T.Quaternion(), bb = new T.Box3(); let best = null;
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || /^road_|^mount_/.test(o.name)) return; let own = false; for (const k in RB) for (let p = o; p; p = p.parent) if (p === RB[k].node) own = true; if (own) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, sc); if (hb * sc.y > .7 && rb * sc.x < 9) obs.push({ x: v.x, z: v.z, r: Math.min(2, rb * sc.x * .6) }); else if (hb * sc.y > .12 && low.length < 6000) low.push(v.x, v.z); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .7 && r < 9 && bb.min.y > -2) obs.push({ x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, r: Math.min(4, r) }); else if (h > .12 && r < 3 && bb.min.y > -2) low.push((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2); } }); } catch (e) { ERR('site', e); }
  for (const clear of [8, 6.5, 5]) { for (let X = bx - 40; X <= bx + 40; X += 2) for (let Z = bz - 40; Z <= bz + 40; Z += 2) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 25; i++) { const h = root.__li.H(X + (i % 5 - 2) * 3, Z + ((i / 5 | 0) - 2) * 3); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 1.2) continue;
      let ok = true; for (const o of obs) if (hyp(o.x - X, o.z - Z) < clear + o.r) { ok = false; break; } if (!ok) continue; let nl = 0; for (let i = 0; i < low.length; i += 2) if (hyp(low[i] - X, low[i + 1] - Z) < 7.5) nl++;   /* low clutter (wrack, stones, tufts) near: each piece counts against the spot */
      for (let a = 0; a < 8; a++) { const yaw = a * PI / 4, fx = Math.sin(yaw), fz = Math.cos(yaw), slope = Math.abs(root.__li.H(X + fx * 3, Z + fz * 3) - root.__li.H(X - fx * 3, Z - fz * 3)), cross = Math.abs(root.__li.H(X + fz * 3, Z - fx * 3) - root.__li.H(X - fz * 3, Z + fx * 3)), score = (hi - lo) * 2 + slope * 2 + cross * 3 + hyp(X - bx, Z - bz) * .03 + Math.min(nl, 40) * .25 - Math.min(lo, 3) * .2; if (!best || score < best.sc) best = { x: X, z: Z, yaw, sc: score, clear }; } }
    if (best) break; }
  return best || { x: bx, z: bz, yaw: 0, sc: -1, clear: 0 };
}
/* a point of the site: lat metres to the side, fwd metres ahead of its middle */
const at = (lat, fwd, up) => { const S0 = DM.site, s = Math.sin(S0.yaw), c = Math.cos(S0.yaw), x = S0.x + lat * c + fwd * s, z = S0.z - lat * s + fwd * c; return new T.Vector3(x, H(x, z) + (up || 0), z); };
const fwdOf = p => { const S0 = DM.site; return (p.x - S0.x) * Math.sin(S0.yaw) + (p.z - S0.z) * Math.cos(S0.yaw); };
function setCap(t) { if (t === V.cap) return; V.cap = t; if (!DM.el) { const e = DM.el = document.createElement('div'); e.id = 'road-cap'; e.style.cssText = 'position:fixed;left:14px;top:14px;z-index:9;max-width:min(640px,calc(100vw - 190px));padding:9px 16px;border-radius:12px;background:rgba(244,238,222,.94);color:#2b2620;font:700 16px/1.3 Georgia,serif;text-align:left;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25)'; document.body.appendChild(e); const c = DM.el2 = document.createElement('div'); c.id = 'road-count'; c.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:9;max-width:calc(100vw - 28px);padding:7px 14px;border-radius:12px;background:rgba(43,38,32,.88);color:#f4eede;font:700 15px/1.3 Georgia,serif;pointer-events:none'; document.body.appendChild(c); } DM.el.textContent = t; }
function setCount() { const t = MD.totals(W), s = 'Stone: pile ' + t.piles + ' kg, ' + (t.scoops ? 'in the scoop ' + t.scoops + ' kg, ' : '') + 'hopper ' + t.hoppers + ' kg, on the ground ' + t.ground + ' kg' + (t.packed ? ' (' + t.packed + ' rolled)' : '') + '. In all ' + t.all + ' kg'; if (s !== V.count) { V.count = s; if (DM.el2) DM.el2.textContent = s; } }
const CLAT = -7.4;   /* the collector waits this far to the side of the roller's lane: clear of it by more than 2 m until its own step */
function demoSetup(sim, scene) {
  const R = RB.roller, C = RB.family; DM.site = demoSite(sim, scene, sim.robots[R.ri]); const S0 = DM.site;
  { const p = at(0, -1); R.x = p.x; R.z = p.z; R.yaw = S0.yaw; seat(R, sim); }
  if (C) { const p = at(CLAT, 2.2); C.x = p.x; C.z = p.z; C.yaw = wrap(S0.yaw + PI); seat(C, sim); }
  buildBoom(); DM.hand.copy(lw(R.node, 0, .4, -.6)); DM.handT.copy(DM.hand);
  DM.pile = at(1.75, -1.55); if (!HOLD) { MD.addPile(W, 'pile', PILE_KG); buildChips(PILE_KG * CHIPS_PER_KG); } if (!HOLD) { const sl = pileSlots(CH.list.length, DM.pile.x, DM.pile.z); CH.list.forEach((c, i) => { c.p.copy(sl[i]); }); }
  if (HOLD) applyFlag(FLAG);
  DM.SEQ = HOLD ? [{ cap: 'Fitted by flag: ' + (V.results.filter(r => r.ok).map(r => MD.FRAMES[r.kind].name + ' ' + (MD.PARTS[r.part] ? MD.PARTS[r.part].name.toLowerCase() : 'trailer')).join(', ') || 'nothing'), fn: () => false }] : script(sim);
}
const wait = s => st => st.t >= s;
function script(sim) {
  const R = RB.roller, C = RB.family, D = DM, hop = () => U.find(u => u.unit === 'roller' && u.part === 'hopper'), SEQ = [], add = (cap, fn, tag) => SEQ.push({ cap, fn, tag });
  add('Standard: the roller as it is. Nothing is fitted', wait(1.5), 'a');
  add('Fitted: a hopper on its back deck (large mount), a spreader on its tail and a scoop on its wrist (small mounts)', st => { if (!st.did) { st.did = true; fitOn('roller', 'back', 'hopper'); fitOn('roller', 'tail', 'spreader'); const r = MD.fit(W, 'roller', 'wrist', 'scoop'); if (!r.ok) V.refusal = r.text; } return st.t >= 2; }, 'b');
  /* the scoop: each cycle the bucket is pushed open-face-first into the pile, curls up with SCOOP_KG of stone lying in it (counted in the scoop), swings over the hopper and turns over; the stone
     falls out and is counted in the hopper when it has landed. No stone is ever held by anything but the bucket's floor and walls. */
  const nGrab = 3, mountP = () => lw(R.node, BK.MOUNT[0], BK.MOUNT[1], BK.MOUNT[2]), dirTo = p => { const m = mountP(), dx = p.x - m.x, dz = p.z - m.z, l = hyp(dx, dz) || 1; return [dx / l, dz / l]; };
  const topY = () => { let y = -1e9; for (const c of CH.list) if (c.st === 'pile') y = Math.max(y, c.p.y); return y; }, digAt = k => { const d = dirTo(D.pile), gy = H(D.pile.x, D.pile.z); return new T.Vector3(D.pile.x + d[0] * k, Math.max(gy + .37, topY() + .06), D.pile.z + d[1] * k); };
  const hopAt = () => { const c = lw(hop().grp, 0, HOP.top, 0), d = dirTo(c); return new T.Vector3(c.x + d[0] * .2, c.y + .5, c.z + d[1] * .2); };
  for (let gi = 0; gi < nGrab; gi++) {
    add(gi ? null : 'Its scoop digs small stones from the pile, carries them in the bucket and tips them into the hopper', st => { D.fT = 0; D.curlT = 1.0; const p = digAt(-.12); p.y += .3; handAt(p); return D.f <= .05 && handThere(); }, gi ? null : 'c');
    add(null, st => { handAt(digAt(-.12)); return handThere() && Math.abs(D.curl - 1) < .02; }, gi === 1 ? 'c_dig' : null);
    add(null, st => { if (!st.did) { st.did = true; st.to = digAt(.26); } handAt(st.to); if (!handThere()) return false;
      const r = MD.dig(W, 'roller', 'pile'); if (!r.ok) { V.refusal = r.text; setCap(r.text); return true; } D.bucket.updateMatrixWorld(true); const bc = D.bucket.localToWorld(new T.Vector3(0, -.24, .03));
      const sc = c => hyp(c.p.x - bc.x, c.p.z - bc.z) - c.p.y * 1.2, take = CH.list.filter(c => c.st === 'pile').sort((a, b) => sc(a) - sc(b)).slice(0, r.kg * CHIPS_PER_KG); take.forEach((c, i) => { c.st = 'held'; c.hx = ((i % 5) - 2) * .075; c.hz = -.06 + (Math.floor(i / 5) % 3) * .085; c.hy = -.31 + Math.floor(i / 15) * .055; c.pt = null; }); relayPile(false); return true; });
    add(null, st => { D.curlT = -.12; const p = st.p || (st.p = D.handT.clone()); if (Math.abs(D.curl + .12) > .5) return false; const q = p.clone(); q.y = hopAt().y; handAt(q); return handThere() && Math.abs(D.curl + .12) < .02; }, gi === 1 ? 'c_carry' : null);
    add(null, st => { handAt(hopAt()); return handThere(); });
    add(null, st => { D.curlT = 2.2; if (D.curl > 1.25 && !st.did) { st.did = true; const h = hop(), n0 = CH.list.filter(c => c.st === 'hopper' || c.st === 'fall').length; let k = 0; for (const c of CH.list) if (c.st === 'held') { c.st = 'fall'; c.host = h; c.sl = hopperSlot(n0 + k); c.hslot = n0 + k; c.vy = 0; k++; } }
      if (!st.did || CH.list.some(c => c.st === 'fall')) return false; if (!st.tipped) { st.tipped = true; const r = MD.tip(W, 'roller'); if (!r.ok) { V.refusal = r.text; setCap(r.text); } } return D.curl >= 2.15; }, gi === 1 ? 'c_tip' : null);
  }
  add(null, st => { D.fT = 1; D.curlT = 0; handAt(lw(R.node, 0, .5, -.5)); return D.f >= 1 && D.cov <= 0; });
  /* drive: the spreader's meter drops stone for every part of a metre driven */
  add('It drives. The spreader drops stone from the hopper in a strip behind: 10 kg for every metre', st => {
    if (!st.did) { st.did = true; R.rem = 3.02; R.curv = 0; MD.setJoint(W, 'roller', 'hopper', 'gate', 1); } const ds = drive(R, st.dt, .45, .35); seat(R, sim);
    if (ds > 0) { const sp = U.find(u => u.unit === 'roller' && u.part === 'spreader'), r = MD.spread(W, 'roller', ds); sp.grp.userData.drum.rotation.x -= ds * 9; if (r.ok && r.kg > 0) dropStone(sp, r); else if (!r.ok && r.why !== 'hopper_empty') { V.refusal = r.text; } }
    if (!R.rem) MD.setJoint(W, 'roller', 'hopper', 'gate', 0); return !R.rem && st.t > 1; }, 'd');
  add(null, wait(1));
  add('Back over the strip: its own drum presses the loose stone flat', st => {
    if (!st.did) { st.did = true; const s0 = Math.min(...CH.segs.map(s => s.fwd)); R.rem = -(fwdOf(R) + .3 * R.k - s0 + .35); R.curv = 0; } drive(R, st.dt, .55, .4); seat(R, sim);
    const c = fwdOf(R) + .3 * R.k; W.ground.forEach((g, i) => { if (!g.packed && CH.segs[i] && CH.segs[i].fwd >= c) { const r = MD.compact(W, i); if (r.ok) { CH.segs[i].packed = true; for (const ch of CH.list) if (ch.drop === i && (ch.st === 'loose' || ch.st === 'drop')) { ch.st = 'packed'; ch.p.y = ch.gy; } } } });
    return !R.rem; }, 'e');
  add(null, wait(1.5), 'e_done');
  if (C) {
    /* the collector (after the owner's drawings 01-Collector and 01-Wrist): a hopper offered to its small wrist socket is refused and stays on its stand; then it takes a hitch and tows the stone trailer */
    add(null, st => { if (!st.did) { st.did = true; const t = trailerFor('family'), p = at(CLAT, 2.2 + .6 * C.k + .19 + TRL.len); t.pose.x = p.x; t.pose.z = p.z; t.pose.yaw = C.yaw; t.placed = true; placeTrailer(t); fitOn('family_trailer', 'bed', 'hopper');
      const g = D.spare = group('road_demo_spare', V.world), q = at(CLAT + 1.7, 3.6); g.position.copy(q); g.rotation.y = C.yaw; buildHopper(g, false); D.phase = 'f'; } return true; });
    add('', st => { if (!st.did) { st.did = true; const r = MD.fit(W, 'family', 'wrist', 'hopper'); V.refusal = r.ok ? null : r.text; setCap('A hopper is offered to the collector\'s wrist socket. Refused: "' + (r.ok ? 'it fits' : r.text) + '". It stays on its stand'); } return st.t >= 3; }, 'f1');
    add('So the collector takes a tow hitch (any robot can): the pin drops through the drawbar eye of the stone trailer', st => { if (!st.did) { st.did = true; fitOn('family', 'tow', 'tow_hitch'); const r = hitchOn('family'); if (!r.ok) V.refusal = r.text; } return st.t >= 2; }, 'f2');
    const legs = [[2.2, 0], [PI * 1.9 / 2, 1 / 1.9], [1.6, 0]];
    legs.forEach((lg, i) => add(i ? null : 'It tows the trailer round a corner. The trailer is pulled by its eye on the hitch pin: it follows, it does not slide', st => { if (!st.did) { st.did = true; C.rem = lg[0]; C.curv = lg[1]; } drive(C, st.dt, .45, .3); seat(C, sim); return !C.rem; }, i ? (i === 1 ? 'f3corner' : null) : 'f3'));
  }
  add('End of the demo: road work parts on mounts, a refusal in plain words, and a trailer any robot can tow', st => { V.done = true; return false; }, 'end');
  return SEQ;
}
/* stone has left the hopper: its chips come off the top of the heap and fall from under the spreader's drum; a slab of fines marks the drop */
function dropStone(sp, r) {
  const ax = sp.grp.userData.axis, o = lw(sp.grp, 0, ax[1] - .1, ax[2]), yaw = RB.roller.yaw, c0 = Math.cos(yaw), s0 = Math.sin(yaw), inHop = CH.list.filter(c => c.st === 'hopper' || c.st === 'fall').sort((a, b) => b.hslot - a.hslot).slice(0, r.kg * CHIPS_PER_KG);
  inHop.forEach((c, i) => { const lat = (hash3(c.i, r.drop, 5) - .5) * (STRIP_W - .1), al = (hash3(c.i, r.drop, 9) - .5) * .12; c.st = 'drop'; c.drop = r.drop; c.host = null; c.p.set(o.x + lat * c0 + al * s0, o.y, o.z - lat * s0 + al * c0); c.gy = H(c.p.x, c.p.z) + .035 + c.sc[1] * .3; c.vy = 0; });
  const last = DM.lastDrop || { x: o.x - s0 * .1, z: o.z - c0 * .1 }, len = hyp(o.x - last.x, o.z - last.z) + .02, mx = (o.x + last.x) / 2, mz = (o.z + last.z) / 2, s = { i: r.drop, x: mx, z: mz, y: H(mx, mz), yaw, len, flat: 0, packed: false, fwd: fwdOf({ x: mx, z: mz }) }; CH.segs[r.drop] = s; DM.lastDrop = { x: o.x, z: o.z };
  if (r.drop < 80) { CH.ribbon.count = Math.max(CH.ribbon.count, r.drop + 1); segMatrix(s); }
}
function runScript(dt) { let guard = 0; while (DM.i < DM.SEQ.length && guard++ < 6) { if (DM.i < 0) DM.i = 0; const s = DM.SEQ[DM.i]; if (!s) return; s.st = s.st || { t: 0 }; s.st.dt = dt; if (!s.st.t && s.cap) setCap(s.cap); if (s.tag && !s.st.t) { V.tag = s.tag; V.times = V.times || {}; if (V.times[s.tag] === undefined) V.times[s.tag] = +(V.clock || 0).toFixed(2); } let done = false; try { done = s.fn(s.st); } catch (e) { ERR('step', e); return; } s.st.t += dt; V.clock = (V.clock || 0) + dt; if (!done) return; DM.i++; V.step = DM.i; dt = 0; } }

/* The demo owns the camera: close on whatever is at work, from one steady side. */
const VIEWS = { side: [PI / 2, .1], quarter: [2.2, .34], front: [.6, .3], rear: [PI - .35, .3], top: [2.2, 1.1], off: [-PI / 2, .14], frontq: [1.0, .3] };
const dirXZ = (rb, p) => { const dx = p.x - rb.x, dz = p.z - rb.z, l = hyp(dx, dz) || 1; return [dx / l, dz / l]; };
function camera(dt, camera3, cam) {
  if (!camera3) return; const R = RB.roller, C = RB.family, S0 = DM.site, D = DM, asp = camera3.aspect || innerWidth / Math.max(1, innerHeight), tv = Math.tan((camera3.fov || 30) * PI / 360), pts = [];
  const bot = (rb, a, b) => { const s = Math.sin(rb.yaw), c = Math.cos(rb.yaw); for (const w of [-.6, .6]) pts.push([rb.x + s * a + c * w, rb.z + c * a - s * w], [rb.x - s * b + c * w, rb.z - c * b - s * w]); }; let az = 2.2, el = .36, tall = 1.5;
  const onC = C && (D.phase === 'f' || (HOLD && Q0.get('bot') === 'collector'));
  if (onC) { bot(C, .8, .9); for (const k in TR) { const t = TR[k]; pts.push([t.pose.x - Math.sin(t.pose.yaw) * .7, t.pose.z - Math.cos(t.pose.yaw) * .7], [t.pose.x, t.pose.z]); } if (D.spare) pts.push([D.spare.position.x, D.spare.position.z]); az = -2.0; el = .56; }
  else { const ld = !HOLD && /^[bc]/.test(V.tag || '');   /* while it loads, the picture closes in on the pile, the boom and the hopper */
    bot(R, ld ? .1 : U.some(u => u.unit === 'roller' && u.mount === 'nose') ? 1.9 : 1.15, 1.75); if (!HOLD && D.pile) { pts.push([D.pile.x, D.pile.z]); const d = dirXZ(R, D.pile); pts.push([D.pile.x + d[0] * .7, D.pile.z + d[1] * .7]); if (ld) { el = .5; tall = 3.0; } else if (U.some(u => u.unit === 'roller' && u.part === 'hopper')) tall = 2.8; } if (CH.segs.length) { for (const s of CH.segs) if (s) { pts.push([s.x, s.z]); break; } const l = CH.segs[CH.segs.length - 1]; if (l) pts.push([l.x, l.z]); } if (HOLD && TR.roller_trailer) pts.push([TR.roller_trailer.pose.x - Math.sin(TR.roller_trailer.pose.yaw) * .7, TR.roller_trailer.pose.z - Math.cos(TR.roller_trailer.pose.yaw) * .7]); }
  const vw = VIEWS[V.view]; if (vw) { az = onC ? vw[0] + PI : vw[0]; el = vw[1]; }
  const base = S0.yaw + az, rx = Math.cos(base), rz = -Math.sin(base), fx0 = Math.sin(base), fz0 = Math.cos(base); let r0 = 1e9, r1 = -1e9, f0 = 1e9, f1 = -1e9;
  for (const q of pts) { const pr = q[0] * rx + q[1] * rz, pf = q[0] * fx0 + q[1] * fz0; r0 = Math.min(r0, pr); r1 = Math.max(r1, pr); f0 = Math.min(f0, pf); f1 = Math.max(f1, pf); }
  const mr = (r0 + r1) / 2, mf = (f0 + f1) / 2, fx = mr * rx + mf * fx0, fz = mr * rz + mf * fz0, wantD = clamp(Math.max((r1 - r0 + .3) / ((DEMO && !HOLD ? .74 : .9) * 2 * tv * asp), ((f1 - f0) * Math.sin(el) + tall * Math.cos(el) + .4) / (.7 * 2 * tv)), 4, 30) * (V.zoom || 1);
  const c = D.cam || (D.cam = { x: fx, z: fz, d: wantD }), k = 1 - Math.exp(-dt * 2.4); c.x += (fx - c.x) * k; c.z += (fz - c.z) * k; c.d += (wantD - c.d) * (1 - Math.exp(-dt * 2));   /* (an exponential ease: the same path at any frame rate) */ if (V.snap) { c.x = fx; c.z = fz; c.d = wantD; V.snap = false; }
  const gy = H(c.x, c.z) + .6, hrel = c.d * Math.sin(el), hd = c.d * Math.cos(el), ex = c.x + Math.sin(base) * hd, ez = c.z + Math.cos(base) * hd;
  camera3.position.set(ex, Math.max(gy + hrel, H(ex, ez) + .5), ez); camera3.lookAt(c.x, gy, c.z); camera3.updateMatrixWorld(true);
  if (cam) { const yT = 'ty' in cam ? (cam.ty = gy) : 0, f = (gy - yT) / Math.max(hrel, .01), hor = hd * (1 + f), py = gy + hrel; cam.theta = base; cam.tx = c.x - Math.sin(base) * hd * f; cam.tz = c.z - Math.cos(base) * hd * f; cam.dist = hyp(hor, py); cam.phi = Math.atan2(py, hor); }
}
if (DEMO) { try { const st = document.createElement('style'); st.textContent = '#gd > *:not(#gd-right):not(#gd-fade):not(#gd-menu):not(#gs-panel),#gd-right > *:not(#gd-menu-btn):not(#gs-chip),#gd-hint,#gd-strip,#gd-phys,#gd-left,#gd-toast,#gd-compass,#gd-ledgerline,#gd-ledger-btn,#gd-notes-btn,#bd,#bd-main,#mn-goal,#mn-say,#crew-hud,.gd-stopchip{display:none !important}'; document.documentElement.appendChild(st); } catch (e) { /* no page */ } }

/* ---------------- the frame (after the camp has placed the robots) ---------------- */
/* one step of at most 1/30 s: a long frame is cut into such steps, so the demo reaches the same states in the same demo-seconds at any frame rate */
function tick(dt, sim) { const n = Math.max(1, Math.ceil(dt / (1 / 30) - 1e-6)); for (let i = 0; i < n; i++) tick1(dt / n, sim); }
function tick1(dt, sim) {
  V.t += dt;
  /* THE DEVICE FAULT OF 5 DECEMBER: the steps read the roller's node (boom mount, hopper rim) to aim the hand. The camp's own frame runs before this one and may have put the node anywhere
     (its sim walks the robot in real time on a device); read then, the hand was sent after a point far off and the boom stretched out of the picture. So the demo's robots are seated BEFORE the
     steps run as well as after; how far the page had moved them is kept (V.drift) so a test can see it. */
  if (DEMO) { for (const k in RB) { const rb = RB[k]; if (rb.seated && rb.node) { rb.node.updateMatrixWorld(true); const e = rb.par.matrixWorld.elements; V.drift = Math.max(V.drift || 0, hyp(e[12] - rb.B.x, e[14] - rb.B.z)); } seat(rb, sim); rb.seated = true; }
    runScript(dt); for (const k in RB) seat(RB[k], sim); poseBoom(dt); } else for (const k in RB) measure(RB[k]);
  if (LAY && root.LI_ROADLAY && root.LI_ROADLAY.tick) { try { root.LI_ROADLAY.tick(dt, sim); } catch (e) { ERR('lay', e); } if (DM.boom && DM.host && DM.host.node) poseBoom(dt); }
  if (GARDEN && root.LI_GARDEN && root.LI_GARDEN.tick) { try { root.LI_GARDEN.tick(dt, sim); } catch (e) { ERR('garden', e); } if (DM.boom && DM.host && DM.host.node) poseBoom(dt); }
  poseParts(dt); for (const k in TR) { const t = TR[k]; if (t.robot) { towFollow(t); placeTrailer(t); towFollow(t); placeTrailer(t); const g = eyeGap(t); if (g !== null) V.gapMax = Math.max(V.gapMax, g); } else placeTrailer(t); }
  if (DEMO) { chipsFrame(dt); setCount(); } else if (LAY && CH.mesh) chipsFrame(dt);
}
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) { T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); }
    SCENE = scene || SCENE; V.cam3 = camera3 || V.cam3; if (!V.world) V.world = group('road_world', null); if (SCENE) { let o = V.world; while (o.parent) o = o.parent; if (o !== SCENE) SCENE.add(V.world); }
    const waiting = bind(rt, sim); if (!V.ready && waiting) return; if (DEMO && !RB.roller) return; if (!Object.keys(RB).length) return;
    if (!V.ready) { if (V.failed) return; try { if (DEMO) demoSetup(sim, SCENE); else if (!LAY) applyFlag(FLAG); } catch (e) { V.failed = true; ERR('setup', e); return; } V.ready = true; V.snap = true; root.LI_ROAD.on = true; }
    else if (!DEMO) for (const k in RB) if (RB[k].fresh) { RB[k].fresh = false; applyFlag(FLAG.filter(f => f.kind === k && !U.some(u => u.unit === k && u.part === f.part))); }
    for (const k in RB) RB[k].fresh = false;
    if (V.frozen) dt = 0; const full = Math.min(LAY ? .5 : .1, dt); V.frames++;   /* (the real road keeps its pace on a slow device: a long frame is cut into small steps, up to half a second of them) */
    if (dt > 0) for (let n = DEMO ? Math.max(1, Math.round(RATE)) : 1; n > 0; n--) tick(DEMO && RATE < 1 ? full * RATE : full, sim); else tick(0, sim);
    V.camArg = cam; if (DEMO) camera(dt, camera3, cam); else if (LAY && root.LI_ROADLAY && root.LI_ROADLAY.frame) root.LI_ROADLAY.frame(dt, camera3, sim, rt); if (GARDEN && root.LI_GARDEN && root.LI_GARDEN.frame) root.LI_GARDEN.frame(dt, camera3, sim, rt);
  } catch (e) { ERR('frame', e); }
}
const wp = o => { o.updateWorldMatrix(true, false); const p = o.getWorldPosition(new T.Vector3()); return [p.x, p.y, p.z]; };
const trisOf = o => { let n = 0; o.traverse(m => { if (m.isMesh && m.geometry) { const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); } }); return n; };
/* THE KIT for the first real road (road_lay.js, &road=1): this file's own parts world, drawn parts, boom, scoop and counted stones, used as they are (nothing is copied).
   sync() draws every part the model has fitted and drops every drawn part the model no longer has; forget(kind) lets go of a robot that is no longer on the page. */
function sync() {
  for (const id in W.units) { const u = W.units[id]; if (u.kind === 'trailer') { if (!TR[id]) buildTrailer(id); const t = TR[id]; if (u.towedBy && t.robot !== u.towedBy && RB[u.towedBy]) { if (!t.placed) standBehind(t, u.towedBy); t.robot = u.towedBy; placeTrailer(t); } } }
  for (const id in W.units) { const u = W.units[id]; if (u.kind !== 'trailer' && (!RB[u.kind] || !RB[u.kind].node)) continue; for (const m in u.fitted) { const pid = u.fitted[m].part; if (pid === 'scoop' || U.some(x => x.unit === id && x.mount === m)) continue; try { build(id, m, pid); } catch (e) { ERR('sync', e); } } }
  for (let i = U.length - 1; i >= 0; i--) { const x = U[i], u = W.units[x.unit]; if (!u || !u.fitted[x.mount] || u.fitted[x.mount].part !== x.part) { U.splice(i, 1); try { drop(x.host && /^road_seat_/.test(x.host.name) ? x.host : x.grp); } catch (e) { /* the old scene is gone */ } } }
}
function forget(kind) { for (let i = U.length - 1; i >= 0; i--) if (U[i].unit === kind) { const x = U[i]; U.splice(i, 1); try { drop(x.host && /^road_seat_/.test(x.host.name) ? x.host : x.grp); } catch (e) { /* gone with its scene */ } } delete RB[kind]; }
const KIT = LAY ? { T: () => T, MD, W, RB, U, TR, CH, DM, BK, HOP, V, CHIPS_PER_KG, STRIP_W, R_DRUM, PAL, H, lw, group, part, hash3, seat, measure, sync, forget, buildChips, pileSlots, relayPile, hopperSlot, buildBoom, handAt, handThere, placeTrailer, tick: (dt, sim) => tick(dt, sim), world: () => V.world, scene: () => SCENE, cam3: () => V.cam3 } : null;
root.LI_ROAD = { on: false, frame, kit: KIT };
root.__road = {
  ready: () => V.ready, demo: DEMO, hold: HOLD, flag: FLAG.slice(), MD, world: () => W, errs: () => V.errs.slice(), notes: () => V.notes.slice(), results: () => V.results.slice(), caption: () => V.cap, countLine: () => V.count, step: () => V.step, tag: () => V.tag, steps: () => DM.SEQ ? DM.SEQ.length : 0, done: () => V.done, refusal: () => V.refusal, site: () => DM.site,
  fitted: () => { const o = {}; for (const id in W.units) o[id] = MD.fittedOf(W, id); return o; },
  /* measured on the drawn scene: how many nodes this file has added, and their triangles */
  report: () => { const out = { added: 0, tris: 0, names: {} }; let sc = SCENE; if (!sc) return out; sc.traverse(o => { if (/^road_/.test(o.name)) { out.added++; out.names[o.name] = (out.names[o.name] || 0) + 1; if (o.isMesh) { const g = o.geometry; out.tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } } }); return out; },
  /* each drawn part: where its seat is in the world, where the model's mount is on the robot (the same point, found another way), whether it hangs under its robot's node, its triangles */
  units: () => U.map(u => { const w = W.units[u.unit], rb = RB[w.kind], host = u.host, o = { unit: u.unit, kind: w.kind, mount: u.mount, part: u.part, base: wp(host), tris: trisOf(u.grp), visible: true, underRobot: false, inScene: false, joints: (() => { const q = MD.instOf(W, u.unit, u.part), j = {}; if (q) for (const k in q.j) j[k] = q.j[k].x; return j; })() };
    for (let p = u.grp; p; p = p.parent) { if (!p.visible) o.visible = false; if (rb && p === rb.node) o.underRobot = true; if (p === SCENE) o.inScene = true; if (TR[u.unit] && p === TR[u.unit].G) o.underTrailer = true; }
    if (rb) { const m = MD.mountOf(w.kind, u.mount); o.mountWorld = (p => [p.x, p.y, p.z])(lw(rb.par, m.seat[0], m.seat[1], m.seat[2])); const s = new T.Vector3().setFromMatrixScale(u.grp.matrixWorld); o.scale = s.x; }
    if (u.part === 'front_blade') { const e = lw(u.grp.userData.tilt, 0, -.2, .15); o.edge = [e.x, e.y, e.z]; o.edgeGround = H(e.x, e.z); } if (u.part === 'edging_rake') { const e = lw(u.grp.userData.lift, 0, .3 - MD.mountOf(w.kind, u.mount).seat[1] * rb.k - .3, (SEATX[w.kind][u.mount] || {}).reach + .13); o.edge = [e.x, e.y, e.z]; o.edgeGround = H(e.x, e.z); }
    return o; }),
  stone: () => ({ model: MD.totals(W), audit: MD.audit(W), chips: CH.mesh ? chipCount() : null, perKg: CHIPS_PER_KG, segs: CH.segs.filter(Boolean).length, segsPacked: CH.segs.filter(s => s && s.packed).length,
    chipY: (() => { const o = { loose: 0, packed: 0, nl: 0, np: 0 }; for (const c of CH.list) { if (c.st === 'loose') { o.loose += c.sc[1] * (1 - .55 * c.flat); o.nl++; } if (c.st === 'packed') { o.packed += c.sc[1] * (1 - .55 * c.flat); o.np++; } } return { loose: o.nl ? o.loose / o.nl : null, packed: o.np ? o.packed / o.np : null }; })() }),
  /* the trailer behind a robot: the pin on the robot, the eye on the drawbar, the gap between them now and the largest seen, the most the axle has ever moved sideways in one step */
  tow: kind => { const t = TR[(kind || 'family') + '_trailer']; if (!t) return null; const e = t.robot ? hitchPoint(t.robot) : null; t.G.updateMatrixWorld(true); const eye = lw(t.G, 0, TRL.eyeY, TRL.len); return { hitched: !!t.robot, pin: e ? [e.x, e.y, e.z] : null, eye: [eye.x, eye.y, eye.z], gap: e ? eye.distanceTo(e) : null, gapMax: V.gapMax, slipMax: V.slip, pose: Object.assign({}, t.pose), wheelY: wp(t.wheels[0])[1] - H(wp(t.wheels[0])[0], wp(t.wheels[0])[2]) }; },
  body: kind => { const rb = RB[kind || 'roller']; return rb ? { x: rb.B.x, y: rb.B.y, z: rb.B.z, yaw: rb.B.yaw, k: rb.k, v: rb.v, spin: rb.spin } : null; },
  boom: () => DM.boom ? { fold: DM.f, curl: DM.curl, cov: DM.cov, yaw: DM.P, aim: (() => { const m = lw(RB.roller.node, BK.MOUNT[0], BK.MOUNT[1], BK.MOUNT[2]), h = U.find(u => u.unit === 'roller' && u.part === 'hopper'), y = p => Math.atan2(p.x - m.x, p.z - m.z); return { pile: DM.pile ? y(DM.pile) : null, hopper: h ? y(lw(h.grp, 0, HOP.top, 0)) : null }; })(), shown: DM.tool.visible, wrist: DM.wrist.toArray(), handT: DM.handT.toArray(), hand: DM.hand.toArray() } : null,
  /* test and capture aids: run the demo on by a time with no drawing between (the same small steps), choose the view, fit and unfit by the model's rule, set a joint */
  /* step the demo by a fixed dt, n times (the frame-rate test). jolt: before every step the roller's node is put where something else on the page might have left it (turned and moved),
     as the camp's own frame does on a device; the demo must not read that pose */
  step: (dt, n, jolt) => { const sim = root.__li.campstart.rt().sim(), R = RB.roller; for (let i = 0; i < n; i++) { if (jolt && R && R.node) { R.node.rotation.y += jolt; R.node.position.x += jolt * 4; R.node.position.z -= jolt * 3; R.node.updateMatrixWorld(true); } tick(dt, sim); if (V.cam3) camera(dt, V.cam3, V.camArg); } return V.step; },
  run: s => { const sim = root.__li.campstart.rt().sim(); for (let t = 0; t < s; t += .05) tick(.05, sim); V.snap = true; return V.step; },
  times: () => Object.assign({}, V.times), drift: () => V.drift || 0, rebound: () => V.rebound || 0,
  /* where the bucket (when it is shown), the pile and the hopper's rim are on the screen: x and y from -1 to 1 (inside the frame), and the worst of them */
  onscreen: () => { const cam = V.cam3; if (!cam || !DM.pile || DM.phase === 'f') return null;   /* (from step f the picture is the collector's) */ cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const out = {}, pr = (n, p) => { const v = p.clone().project(cam); out[n] = [+v.x.toFixed(3), +v.y.toFixed(3)]; out.worst = Math.max(out.worst || 0, Math.abs(v.x), Math.abs(v.y), v.z > 1 ? 9 : 0); };
    pr('pile', DM.pile.clone().setY(H(DM.pile.x, DM.pile.z) + .1)); const h = U.find(u => u.unit === 'roller' && u.part === 'hopper'); if (h) { h.grp.updateWorldMatrix(true, false); for (const [i, sx, sz] of [[0, -1, -1], [1, 1, -1], [2, -1, 1], [3, 1, 1]]) pr('rim' + i, lw(h.grp, sx * HOP.tw / 2, HOP.top, sz * HOP.td / 2)); }
    if (DM.tool && DM.tool.visible && DM.bucket) { DM.bucket.updateWorldMatrix(true, false); pr('bucket', DM.bucket.localToWorld(new T.Vector3(0, -.24, .03))); } return out; },
  gap: () => { const a = RB.roller, b = RB.family; if (!a || !b || !a.node || !b.node) return null; const A = new T.Box3().setFromObject(a.node), B = new T.Box3().setFromObject(b.node); for (const u of U) if (u.grp && (u.unit === 'roller' || u.unit === 'family')) (u.unit === 'roller' ? A : B).expandByObject(u.grp);
    const dx = Math.max(0, A.min.x - B.max.x, B.min.x - A.max.x), dz = Math.max(0, A.min.z - B.max.z, B.min.z - A.max.z); return +hyp(dx, dz).toFixed(3); },
  scoop: () => ({ kg: MD.totals(W).scoops, held: CH.list ? CH.list.filter(c => c.st === 'held').length : 0, fall: CH.list ? CH.list.filter(c => c.st === 'fall').length : 0, curl: DM.curl }),
  runTo: (tag, max) => { const sim = root.__li.campstart.rt().sim(); let t = 0; for (; t < (max || 400) && V.tag !== tag && !V.done; t += .05) tick(.05, sim); V.snap = true; return V.tag === tag; },
  view: v => { V.view = v; V.snap = true; return !!VIEWS[v]; }, freeze: on => { V.frozen = !!on; return V.frozen; }, zoom: k => { V.zoom = k; V.snap = true; return k; }, fit: (unit, mount, partId) => fitOn(unit, mount, partId), unfit: (unit, mount) => unfitOn(unit, mount), hitch: kind => hitchOn(kind),
  joint: (unit, partId, j, g) => MD.setJoint(W, unit, partId, j, g), H: (x, z) => H(x, z)
};
})(typeof window !== 'undefined' ? window : globalThis);
