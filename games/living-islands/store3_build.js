/* THE STONE STORE, PART 1 (The Gift, ?game=gift&level=1&store=2). Owner: "no magic, only physical actions; every piece is accounted for".
   Rules: atlas/blueprints/B_Stone_Store.json (positions of the four footings, shoes, posts, headers and their screws; read byte for byte from store/store3_blueprint.js)
   with the CAIRN ENGINEERING DECISIONS in atlas/blueprints/STONE_STORE_STRESS_TEST.md taking precedence where they differ:
     1 dressed stone footing blocks 0.40 x 0.40 x 0.20 m, ONE bolt up through each from below with a plate under the block (the blueprint's two "threaded footing bolts" per shoe are replaced by it),
       50 mm compacted gravel in a dug pocket, block top 20 mm proud. So everything above the footings sits 20 mm higher than the blueprint (DZ below); the page test compares against blueprint + DZ.
     2 tilt-up: each end frame (2 posts + header, hanger cleats fixed first) is screwed together FLAT on dunnage by the crab, then pulled up by a winch on a guyed A-frame (plate 16) about pivot shoes on the bolts;
       the winch is driven by the crab's REAR power take-off docked into the winch's drive dock (GIFT_MASTER_PLAN.md, 7 Dec 15:45). Two guy lines per frame.
     3 lift rules (engineering_rev2): ground-screw anchors; take slack, TRIAL LIFT 50 mm and pause, check the anchors; the brake holds whenever the drive stops; never release a sling under load; set down before unhooking.
   WHERE: the island plan's reserved 'stone store' plot (g-plan-1, plan/island_plan.js, 10 x 11 m); the work area is centred on it and still checked 0.6 m clear of every scene object.
   ONE A-FRAME (CAIRN ruling 1, 7 Dec): the rear frame lies forward over the footprint and is pulled up from BEHIND, the front frame lies rearward and is pulled up from IN FRONT, so the one A-frame
     is moved between the lifts: lowered outward behind the store, taken apart (two legs 13.5 kg, bar 3.6 kg, head 4 kg), onto the collector's bed, its three anchors pulled and screwed in again at
     the front, the collector carries the pieces round, the crab lays them out lying inward over the empty footprint, pins them and raises it. The winch stays put on the right side; its rope runs along
     the ground to a snatch block on the A-frame's right foot, then up the leg to the head sheave. Guy lines: the A-frame's back guy + two per frame = 5.
   HEAVY PIECES (CAIRN ruling 3): the crab never lifts a stone block or a post with its grip. The collector brings the four blocks on its bed; the crab hooks a two-rail plank skid on the bed edge and
     eases each block down it into its pocket (the hold-back force is logged). The posts lie on dunnage bearers run out to the left of the footprint and are DRAGGED sideways along them into place.
     The arm's reach is clamped to 2.0 m (checked every tick, __store3.extra().reachMax).
   HONEST (simplified): the arm is one telescoping boom; the headers (22 kg) are still lifted with the grip, above the arm's ~10 kg light rating at reach (the worst load x reach is logged as momMax).
     The blocks' bolt and plate were fitted at the camp saw where they were drilled; the collector arrives loaded (its loading at camp is not shown) and its carrying rating is not measured
     (4 blocks, 307 kg). The kit (posts, headers, small parts, screws on a rack, gravel tub) is pre-laid on the site, not brought by the collector. Ropes are straight lines (a slack guy sags).
     Robots drive in straight lines between hand-picked waypoints; ropes are not tested against the robots.
   Loaded only with &game=gift&level=1&store=2 and not with &bench / &road / &garden (one loader line in islands_look.html). A DEVELOPER LINK: a fresh day, crew working, li.gift.day1 never read or written. */
(function (root) {
'use strict';
root.LI_STORE3 = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('store') !== '3' || Q0.get('road') || Q0.get('garden') || Q0.get('bench')) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, rad = d => d * PI / 180;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const RATE = clamp(Number(Q0.get('storerate') || 2.2), .25, 60), CRAB_HASH = 'bb1ec8a239', GAP = .6, DZ = .02;
let T = null, MAT = null, SCENE = null, BP = null, ABP = null, FBP = null;
const V = { errs: [], ready: false, failed: null, t: 0, started: false, tapAt: null, moveAt: null, stepNo: 0, say: '', finished: false, frames: 0, jump: 0, jumpWhat: '', taps: 0, rebuilds: 0, view: 'site', hid: 0, doneSteps: 0, log: [],
  reachMax: 0, reachBad: 0, reachWhat: '', momMax: { v: 0 }, heavyGrip: [], holdBack: [], drags: [], afMoves: [], blocksLeft: 4, blocksDelivered: 0, screwsDriven: 0, screwsPulled: 0, ext: null, colThru: 0, colThruWhat: '', brakeBad: 0, brakeChecks: 0, slingBad: 0, slingChecks: 0, thru: 0, thruWhat: '', thruChecks: 0, trials: [], liftBad: [], readings: [], plumb: [], guysOff: [], dirt: { dug: 0, back: 0, gravel: 0 } };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const H = (x, z) => root.__li.H(x, z);

/* ------------------------------------------------ axes: page (x right, y up, z toward the viewer) from blueprint (x right, y rearward, z up) ------------------------------------------------ */
const bp = c => ({ x: c[0], y: c[2], z: -c[1] });
let CM = null, CMI = null;
function bpQ(rpy) { if (!CM) { CM = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0)); CMI = CM.clone().invert(); }
  const R = new T.Matrix4().makeRotationFromEuler(new T.Euler(rad(rpy[0]), rad(rpy[1]), rad(rpy[2]), 'ZYX')); return new T.Quaternion().setFromRotationMatrix(CM.clone().multiply(R).multiply(CMI)); }
const axesQ = () => { bpQ([0, 0, 0]); return new T.Quaternion().setFromRotationMatrix(CM); };
const rotX = (v, deg) => { const a = rad(deg), c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };

/* ------------------------------------------------ paints and parts (store_build.js's) ------------------------------------------------ */
const PAL = { steel: 0x8f979a, steelD: 0x5c6366, yellow: 0xd9a520, red: 0xb5442e, blue: 0x3f6f9f, green: 0x3f9a4f, dark: 0x2a2622, iron: 0x3d4144, scaffold: 0xbfa476, scaffold2: 0xa98c5f, stripe: 0x7d6a4a,
  pine: 0xe3c791, pine2: 0xd5b67a, fresh: 0xf3e2b8, wood: 0x9a7b55, gravel: 0x8b8a84, gravel2: 0x6f6e69, stone: 0x9a958b, stone2: 0x847f76, stone3: 0xaaa497, orange: 0xd9772a, blade: 0xb7c0c4,
  dirt: 0x6b5236, dirt2: 0x5a432b, dirtD: 0x3b2c1c, pad: 0x8a7556, rope: 0xd8cfb0, ropeD: 0x9c8f6a, pole: 0x8a6a45, pole2: 0x75583a, brakeOn: 0xc0392b, solar: 0x1d3550, brakeOff: 0x3f9a4f };
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function Acc() { this.p = []; this.c = []; }
Acc.prototype.add = function (geo, m, col) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); const pos = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), cen = new T.Vector3(), k = new T.Color();
  for (let i = 0; i < pos.count; i += 3) { a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const key = typeof col === 'function' ? col(cen, n) : col, q = hash3(Math.round(cen.x * 61), Math.round(cen.y * 61), Math.round(cen.z * 61)); k.setHex(PAL[key] === undefined ? 0xff00ff : PAL[key]).convertSRGBToLinear();
    const j = .92 + .16 * q + (n.y > .5 ? .05 : n.y < -.5 ? -.14 : 0); for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r * j, k.g * j, k.b * j); } }
  g.dispose(); if (g !== geo) geo.dispose(); return this; };
Acc.prototype.box = function (w, h, d, x, y, z, col, rx, ry, rz) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)); m.setPosition(x, y, z); return this.add(new T.BoxGeometry(w, h, d), m, col); };
Acc.prototype.cyl = function (r0, r1, h, seg, x, y, z, col, axis) { const m = new T.Matrix4(); if (axis === 'x') m.makeRotationZ(PI / 2); else if (axis === 'z') m.makeRotationX(PI / 2); m.setPosition(x, y, z); return this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, false), m, col); };
Acc.prototype.mesh = function (name) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); G.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); G.computeVertexNormals();
  const me = new T.Mesh(G, MAT); me.name = name; me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; return me; };
const part = (name, f) => { const a = new Acc(); f(a); return a.mesh(name); };
const group = (name, parent) => { const g = new T.Group(); g.name = name; if (parent) parent.add(g); return g; };
function woodGeo(L, W, Tk, kind) {
  const g = new T.BoxGeometry(L, W, Tk, Math.max(1, Math.round(L / .12)), 1, 1).toNonIndexed(), pos = g.attributes.position, col = new Float32Array(pos.count * 3), k = new T.Color(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), cen = new T.Vector3();
  for (let i = 0; i < pos.count; i += 3) { a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const q = hash3(Math.round(cen.x * 8), Math.round(cen.y * 40), Math.round(cen.z * 40)); let key;
    if (kind === 'steel') key = q < .5 ? 'steel' : 'steelD'; else if (kind === 'stone') key = q < .33 ? 'stone' : q < .66 ? 'stone2' : 'stone3'; else if (Math.abs(n.x) > .9) key = 'fresh'; else if (kind === 'pine') key = q < .5 ? 'pine' : 'pine2'; else key = Math.abs(n.z) > .9 && q < .22 ? 'stripe' : q < .55 ? 'scaffold' : 'scaffold2';
    k.setHex(PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(cen.x * 13), Math.round(cen.y * 77), Math.round(cen.z * 77)) + (n.z > .5 ? .05 : n.z < -.5 ? -.12 : 0);
    for (let v = 0; v < 3; v++) { col[(i + v) * 3] = k.r * j; col[(i + v) * 3 + 1] = k.g * j; col[(i + v) * 3 + 2] = k.b * j; } }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/* any piece: root (moves) > mesh in its blueprint axes (length x, width y, thickness z) */
function mkPiece(name, geo) { const root = new T.Group(); root.name = name; const m = geo.isMesh ? geo : new T.Mesh(geo, MAT); m.name = name + '_m'; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.quaternion.copy(axesQ()); root.add(m); return root; }
function mkScrewGeo(L, r) { const a = new Acc(); a.cyl(r, r, L - .006, 8, .003, 0, 0, 'steel', 'x'); a.cyl(r * 1.8, r * 1.8, .006, 8, -L / 2 + .003, 0, 0, 'steelD', 'x'); for (let i = 1; i < 7; i++) a.cyl(r * 1.25, r * 1.25, .002, 8, -L / 2 + .006 + i * (L - .012) / 7, 0, 0, 'steelD', 'x'); return a.mesh('s'); }

/* ------------------------------------------------ the pieces of part 1 ------------------------------------------------ */
const PCS = {};
const CORN = { FL: { x: 0, y: 0, side: -1, fr: 'F' }, FR: { x: 2, y: 0, side: 1, fr: 'F' }, RL: { x: 0, y: 2.9, side: -1, fr: 'R' }, RR: { x: 2, y: 2.9, side: 1, fr: 'R' } };
const FRAMES = {
  R: { id: 'R', posts: ['postRL', 'postRR'], header: 'headerR', hs: ['F21', 'F22', 'F23', 'F24'], hdir: [0, -1, 0], corners: ['RL', 'RR'], shoeScrews: ['F11', 'F12', 'F15', 'F16'], P: [2.81, DZ], flat: 90, ang: 90, st: 'R', name: 'rear' },
  F: { id: 'F', posts: ['postFL', 'postFR'], header: 'headerF', hs: ['F17', 'F18', 'F19', 'F20'], hdir: [0, 1, 0], corners: ['FL', 'FR'], shoeScrews: ['F3', 'F4', 'F7', 'F8'], P: [.08, DZ], flat: -90, ang: -90, st: 'F', name: 'front' } };
function readBlueprints() {
  BP = JSON.parse(root.LI_STORE2_BP_TEXT); ABP = JSON.parse(root.LI_BENCH_BP_TEXT); FBP = JSON.parse(root.LI_FRAME_BP_TEXT); const B = {}; for (const p of BP.pieces) B[p.id] = p;
  const add = (id, o) => { PCS[id] = Object.assign({ id, state: 'laydown', root: null, frame: null, src: 'blueprint' }, o); };
  const fromBp = (id, extra) => { const p = B[id]; add(id, Object.assign({ kind: p.kind, L: p.LWT_m[0], W: p.LWT_m[1], T: p.LWT_m[2], c: [p.centre_m[0], p.centre_m[1], p.centre_m[2] + DZ], rpy: p.roll_pitch_yaw_deg.slice(), mass: p.mass_kg, screw: p.shape === 'cylinder', boxes: p.solid_boxes_world || null }, extra || {})); };
  for (const k in CORN) { const C = CORN[k], s = C.side, half = k[0] === 'F' ? .08 : .09, sh = B['shoe' + k];
    /* the block: blueprint centre z -0.10, raised 20 mm (top 20 mm proud) */
    fromBp('base' + k, { kind: 'dressed stone footing block', mass: 76.8 }); PCS['base' + k].c[2] = -.08;
    const bx = sh.solid_boxes_world[1][1][0], by = C.y;   /* the bolt goes up under the shoe's base leg */
    add('bolt' + k, { kind: 'footing bolt (CAIRN 1: one, up from below)', L: .25, W: .02, T: .02, c: [bx, by, -.065], rpy: [0, -90, 0], screw: true, mass: .62, src: 'cairn' });
    add('plate' + k, { kind: 'bolt plate under the block', L: .1, W: .1, T: .008, c: [bx, by, -.184], rpy: [0, 0, 0], mass: .63, src: 'cairn' });
    add('nut' + k, { kind: 'shoe nut', L: .032, W: .032, T: .016, c: [bx, by, DZ + .012 + .008], rpy: [0, 0, 0], mass: .05, src: 'cairn' });
    fromBp('shoe' + k, { kind: 'pivot shoe (blueprint cast angle, one bolt)' });
    fromBp('post' + k, { frame: C.fr });
    /* hanger cleat under the side beam (CAIRN 5), on the post's outer face; top at the beam's underside at this post */
    const zc = 2.2791794302323365 + (C.y - 1.45) * Math.tan(rad(15)) - .07 / Math.cos(rad(15)) + DZ, cx = C.x + s * (half + .055);
    add('cleat' + k, { kind: 'hanger cleat', L: .11, W: .1, T: .06, c: [cx, C.y, zc - .03], rpy: [0, 0, 0], mass: .35, frame: C.fr, src: 'cairn' });
    for (const j of [0, 1]) add('cleat' + k + '_s' + (j + 1), { kind: 'cleat screw', L: .16, W: .008, T: .008, c: [C.x + s * (half + .11 - .08), C.y + (j ? .025 : -.025), zc - .03], rpy: [0, 0, s < 0 ? 0 : 180], screw: true, mass: .03, frame: C.fr, dir: [-s, 0, 0], src: 'cairn' });
  }
  for (const f of ['F', 'R']) { const Fr = FRAMES[f]; fromBp(Fr.header, { frame: f }); for (const id of Fr.hs) fromBp(id, { frame: f, dir: Fr.hdir });
    for (const id of Fr.shoeScrews) { fromBp(id); const p = PCS[id]; p.dir = [p.c[0] < 1 ? 1 : -1, 0, 0]; } }
  addPart3(B, add, fromBp);
  V.heads = ['F1', 'F2', 'F3', 'F4'].map(id => { const p = ABP.pieces.find(q => q.id === id); return { x: p.centre_m[0], y: p.centre_m[1] }; });
}
/* the steps of part 1 (the CAIRN build order: footings -> winch/A-frame + PTO dock -> tilt-up rear frame -> the A-frame moved -> front frame; rear first, see WHY above) */
const K4 = ['FL', 'FR', 'RL', 'RR'];
const STEPS = [
  { n: 1, say: 'At the site the crab swaps its arm for the telescopic crane arm (top mount, locking pins) and tries its outriggers.', installs: [] },
  { n: 2, say: 'Side beams: shims, then the winch lifts each beam onto its hanger cleats (trial lift 50 mm, pause, brake) and the crab screws it from within 2.0 m.', installs: ['sideShimL', 'F25', 'sideL', 'F26', 'F27', 'sideShimR', 'F28', 'sideR', 'F29', 'F30'] },
  { n: 3, say: 'The two roof rails across the side beams, placed and screwed by the crane arm.', installs: ['railF', 'F31', 'F32', 'railR', 'F33', 'F34'] },
  { n: 4, say: 'Four side packs and braces, two rear packs and braces.', installs: ['packLF', 'F35', 'braceLF', 'F36', 'F37', 'packLR', 'F38', 'braceLR', 'F39', 'F40', 'packRF', 'F41', 'braceRF', 'F42', 'F43', 'packRR', 'F44', 'braceRR', 'F45', 'F46', 'rearPackL', 'F47', 'rearBraceL', 'F48', 'F49', 'rearPackR', 'F50', 'rearBraceR', 'F51', 'F52'] },
  { n: 5, say: 'Inspection: the probe is lowered onto each post top until it touches (plumb); then the four frame guys come off one at a time.', installs: [] },
  { n: 6, say: 'The roof, panel by panel, fed from the side: the A-frame moves to the store\'s left end with a jib on its head; each panel is lifted off a trestle rack, carried over lane 1 by the jib trolley, set on both rails, chocked, then drawn sideways along the rails into its lane by the winch through a sheave on the rails\' right end; then screwed.', installs: ['roofP4', 'chock4', 'chock4_s', 'F54', 'F56', 'roofP3', 'chock3', 'chock3_s', 'roofP3_s1', 'roofP3_s2', 'roofP2', 'chock2', 'chock2_s', 'roofP2_s1', 'roofP2_s2', 'roofP1', 'chock1', 'chock1_s', 'F53', 'F55'] },
  { n: 7, say: 'The parts shelf: shim, backer rail, two brackets, the shelf.', installs: ['shim', 'F57', 'backer', 'F58', 'F59', 'F60', 'F61', 'bracketF', 'F62', 'F63', 'bracketR', 'F64', 'F65', 'shelf', 'F66', 'F67'] }];

const NSTEP = STEPS.length;

/* ------------------------------------------------ the site layout (blueprint x, y in metres; the store's front-left post centre at 0,0) ------------------------------------------------ */
/* ONE A-frame (CAIRN ruling 1): legs from feet at x -0.5 / 2.5 to the head 3.4 m above the feet line; it stands behind the rear frame (feet y 3.3, leaning 5 deg in, lowered OUTWARD to lie),
   then in front of the front frame (feet y -0.4, leaning 5 deg in, laid out lying INWARD over the empty footprint to be raised). ang: + turns the head toward -y (front). */
const LEGX = [-.5, 2.5], AH = 3.4, BARF = .45, GRIPF = .4;
const STN = { R: { feet: 3.3, erect: 5, lying: -90, back: [1, 5.3], raise: [-1.1, 3.9] }, F: { feet: -.4, erect: -5, lying: -90, out: 88, back: [1, -2.0], raise: [-1.1, .25] },
  /* SIDE FEED (CAIRN 8 Dec): off the store's left end, legs splayed fore-aft (feet line along y, outside both rail lines), standing plumb; lowered outward (to -x) to lie; the jib on the head points at the store */
  S: { o: [-.85, 1.45], u: [0, 1], n: [1, 0], erect: 0, lying: 90, back: [-2.6, 1.45], raise: [-2.0, -.6, PI] } };
/* the winch stays put (right side, middle): its rope runs along the ground to a snatch block on the A-frame's right foot, then up the leg to the head sheave */
const WINCH = [4.6, 1.45], DOCKAPP = [2.6, 1.45];
const GSP = { W: [4.6, 1.95], GA: [-.35, -.3], GB: [2.6, 4.3], GC: [-.6, 3.6] };   /* the winch's anchor and the three guy anchors (the A-frame's three anchors move with it) */
const HEAPS = { FL: [0, -.95], FR: [2, -.95], RL: [.3, 3.5], RR: [1.7, 3.5] };
const STAND = { FL: [-.95, .5, 1], FR: [2.95, .5, -1], RL: [-.95, 2.55, 1], RR: [2.95, 2.55, -1] };
const PROBEX = { L: -.5, R: 2.6 };   /* while the collector stands beside a corner the crab keeps further in */   /* kept inboard of the A-frame feet (y -.4 / 3.3) */   /* [x, y, facing +x (1) or -x (-1)] */
/* the kit: posts on the dunnage bearers left of the footprint (dragged in sideways), headers on the ground front and back, small parts in two trays, the ground screws on a rack, gravel in a tub.
   The four stone blocks (bolt and plate fitted at the camp saw where they were drilled) ride on the collector's bed. */
const LAY = { posts: { postRR: -.45, postRL: -.75, postFR: -1.05, postFL: -1.35 }, headers: { headerR: [1, -.55], headerF: [1, 3.7] },
  trayL: [-.6, -1.9], trayR: [2.7, -1.9], tub: [.25, -2.15], gravelStand: [.25, -1.3], rack: [1.4, -1.95], rackStand: [1.85, -1.4] };
const BLOCKAT = { FL: { col: [-2.45, 0], stand: [-.98, 1.02, 'ny'] }, RL: { col: [-2.45, 2.9], stand: [-.85, 2.1, 'py'] }, FR: { col: [4.45, 0], stand: [2.95, 1.0, 'ny'] }, RR: { col: [4.45, 2.9], stand: [2.85, 2.1, 'py'] } };   /* the crab stands inside the footprint, the skid between it and the collector */
const COLPARK = [3.6, 6.4];   /* off the back, clear of the crab's lanes */
const WORKS = { R: { L: [-1.0, .5], R: [3.0, .5] }, F: { L: [-1.2, 2.0], R: [3.2, 2.0] } };   /* where the crab stands to put each frame together (left facing +x, right facing -x) */
const LANE = { L: -1.35, R: 3.2, mid: 1.45, front: -1.3, rear: 4.9 };   /* the crab's walkways: down each side; across the middle while no frame lies there, else in front (A-frame behind) or behind (A-frame in front) */
const DUN = [{ y: .9 }, { y: 1.9 }], DUNX = [-1.6, 2.45];   /* two dunnage bearers across the footprint, run out to the left under the laid-out posts */
const MU = .5, ARMMAX = 2.0, ARMMOM = 26;   /* stone on timber friction; the arm's reach is clamped to 2.0 m (CAIRN ruling 3); arm rating about 10 kg at 2.6 m = 26 kg m (decision 10) */
const CORE = { x0: -3.4, x1: 5.25, y0: -2.6, y1: 6.2 };   /* the planned core of the work, centred on the plan's plot */
let AREA = { x0: -4.1, x1: 6.2, y0: -4.0, y1: 9.3 };   /* the work area actually used (robots with their legs, the collector turning, the build and kit), measured in a full run (__store3.extent(): x -4.05..6.16, y -3.95..9.24); the overlap check uses this */
const GRID = { x0: -2.2, x1: 3.5, z0: -2.6, z1: 3.1 };

/* ------------------------------------------------ the sites (bench: bench_build.js's rules, as store_build.js; the store: open ground near the bin site, 0.6 m clear) ------------------------------------------------ */
function sceneBoxes(scene, skip) {
  const out = []; if (!scene) return out; const m4 = new T.Matrix4(), bb = new T.Box3(), bb2 = new T.Box3();
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible) return; for (let p = o; p; p = p.parent) if (skip(p)) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const add = b => { const h = b.max.y - b.min.y, r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2; if (h > .12 && r < 7 && r > .01 && b.max.y > -1 && b.min.y < 40) out.push([b.min.x, b.min.z, b.max.x, b.max.z, (o.name || (o.parent && o.parent.name) || 'mesh')]); };
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); bb2.copy(g.boundingBox).applyMatrix4(m4); add(bb2); } } else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); add(bb); } }); } catch (e) { ERR('boxes', e); }
  return out;
}
function obstaclesFor(sim, scene, noShrub) {
  const obs = sceneBoxes(scene, o => /^store3_/.test(o.name)).map(b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.min(3, Math.max(b[2] - b[0], b[3] - b[1]) / 2 * .85), 'mesh:' + b[4]]), items = (() => { try { return root.__li.world.items(); } catch (e) { return null; } })();
  if (items) { for (const t of items.trees || []) obs.push([t[0], t[1], 1.4, 'tree']); if (!noShrub) for (const t of items.shrubs || []) obs.push([t[0], t[1], .6, 'shrub']); for (const t of items.tents || []) obs.push([t[0], t[1], 3.2, 'tent']); for (const t of items.rocks || []) obs.push([t[0], t[1], 1.4, 'rock']); }
  const pl = sim.pl || {}; for (const p of pl.pieces || []) obs.push([p.x, p.z, Math.max(p.padR || 0, 3.4), 'piece:' + p.kind]); for (const w of pl.work || []) obs.push([w.x, w.z, 2.6, 'work']); for (const c of pl.clearAll || []) obs.push([c.x, c.z, c.r || 2, c.corridor ? 'corridor' : 'pad']);
  return obs;
}
function findBench(sim, scene, P) {
  const yard = sim.pl.yard, YP = sim.YP || {}, rect = yard.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 }, ob = YP.bench || { x: yard.x, z: yard.z };
  let F = null; try { F = root.__li.world.camp(); } catch (e) { F = null; }
  const obs = obstaclesFor(sim, scene, P.noShrub), cy = Math.cos(yard.yaw), sy = Math.sin(yard.yaw), toLocal = (x, z) => { const dx = x - yard.x, dz = z - yard.z; return [dx * cy - dz * sy, dx * sy + dz * cy]; };
  const pts = []; for (let x = GRID.x0; x <= GRID.x1 + 1e-6; x += .7) for (let z = GRID.z0; z <= GRID.z1 + 1e-6; z += .7) pts.push([x, z]);
  const feet = V.heads.map(h => [h.x, -h.y]), TC = [V.heads.reduce((q, h) => q + h.x, 0) / 4, -V.heads.reduce((q, h) => q + h.y, 0) / 4];
  let best = null;
  for (let ox = ob.x - 34; ox <= ob.x + 34; ox += P.step) for (let oz = ob.z - 34; oz <= ob.z + 34; oz += P.step) for (let k = 0; k < P.ny; k++) {
    const yaw = k * 2 * PI / P.ny, c = Math.cos(yaw), s = Math.sin(yaw), W = (x, z) => ({ x: ox + x * c + z * s, z: oz - x * s + z * c }), tw = W(TC[0], TC[1]), dOb = hyp(tw.x - ob.x, tw.z - ob.z); if (dOb > 36 || (best && dOb > best.sc)) continue;
    if (H(ox, oz) < 1.0) continue; let lo = 1e9, hi = -1e9, bad = false;
    for (const p of pts) { const w = W(p[0], p[1]), h = H(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (lo < 1.0 || hi - lo > P.spread) { bad = true; break; } } if (bad) continue;
    for (const p of pts) { const w = W(p[0], p[1]), l = toLocal(w.x, w.z);
      if (Math.max(-rect.left - P.ym - l[0], 0, l[0] - rect.right - P.ym) === 0 && Math.max(-rect.back - P.ym - l[1], 0, l[1] - rect.front - P.ym) === 0) { bad = true; break; }
      if (hyp(w.x - ob.x, w.z - ob.z) < P.obR) { bad = true; break; } if (F && hyp(w.x - F.x, w.z - F.z) < 3.5) { bad = true; break; }
      for (const o of obs) if (hyp(o[0] - w.x, o[1] - w.z) < o[2] + P.margin) { bad = true; break; } if (bad) break; }
    if (bad) continue; let fl = 1e9, fh = -1e9; for (const f of feet) { const w = W(f[0], f[1]), h = H(w.x, w.z); fl = Math.min(fl, h); fh = Math.max(fh, h); } if (fh - fl > P.fspread) continue;
    const toOb = Math.atan2(ob.x - tw.x, ob.z - tw.z), sc = (hi - lo) * 3 + (fh - fl) * 6 + dOb + .6 * (1 - Math.cos(wrap(yaw - toOb))); if (!best || sc < best.sc) best = { sc, ox, oz, yaw, lo, hi, fl, fh, dOb };
  }
  return best;
}
const LADDER = [{ name: 'strict', spread: .55, fspread: .16, margin: .7, ym: 1.8, obR: 2.6, noShrub: false, step: 1, ny: 16 }, { name: 'close', spread: .7, fspread: .2, margin: .45, ym: 1.4, obR: 2.3, noShrub: true, step: 1, ny: 16 }];
function chooseBench(sim, scene) { let pick = null; for (const P of LADDER) { const s = findBench(sim, scene, P); if (s && (!pick || s.dOb < pick.dOb - 2)) pick = s; if (s && s.dOb <= 6) break; } return pick; }
const ownOrCrew = o => /^store3_/.test(o.name) || (V.crewNodes && V.crewNodes.has(o));
/* a turned rectangle (site frame, page x / z) against plan boxes and circles: the least gap */
function rectGap(cx, cz, yaw, R, b) { const c = Math.cos(yaw), s = Math.sin(yaw), l = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(p => { const dx = p[0] - cx, dz = p[1] - cz; return [dx * c - dz * s, dx * s + dz * c]; });
  const lx0 = Math.min(...l.map(q => q[0])), lx1 = Math.max(...l.map(q => q[0])), lz0 = Math.min(...l.map(q => q[1])), lz1 = Math.max(...l.map(q => q[1])); return hyp(Math.max(R.x0 - lx1, 0, lx0 - R.x1), Math.max(R.z0 - lz1, 0, lz0 - R.z1)); }
const AREAP = () => ({ x0: AREA.x0, x1: AREA.x1, z0: -AREA.y1, z1: -AREA.y0 });   /* the work area in site page axes (z = -y) */
/* the stone bin's own site rule (store_build.js chooseBin), used only to know WHERE the bin will stand: the store goes on open ground nearest to it */
const BINAREA = { x0: -.6, x1: 5.7, z0: -3.2, z1: 3.3 };
function searchSite(sim, scene, centre, R, rMin, rMax, step, fstep) {
  const obsC = obstaclesFor(sim, scene, false).filter(o => !/^mesh:/.test(o[3])), boxes = sceneBoxes(scene, ownOrCrew).filter(b => hyp((b[0] + b[2]) / 2 - centre.x, (b[1] + b[3]) / 2 - centre.z) < 60), yard = sim.pl.yard, rect = yard.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 };
  if (W3.bench) { W3.bench.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(W3.bench); boxes.push([bb.min.x, bb.min.z, bb.max.x, bb.max.z, 'workbench']); }
  const cy = Math.cos(yard.yaw), sy = Math.sin(yard.yaw), inYard = (x, z) => { const dx = x - yard.x, dz = z - yard.z, lx = dx * cy - dz * sy, lz = dx * sy + dz * cy; return lx > -rect.left - .3 && lx < rect.right + .3 && lz > -rect.back - .3 && lz < rect.front + .3; };
  const info = { tried: 0, why: {} }, why = r => { info.why[r] = (info.why[r] || 0) + 1; }; let best = null;
  const fp = []; for (let x = R.x0; x <= R.x1 + 1e-6; x += (fstep || .5)) for (let z = R.z0; z <= R.z1 + 1e-6; z += (fstep || .5)) fp.push([x, z]);
  for (let r = rMin; r <= rMax; r += step) { for (let k = 0; k < 36; k++) { const a = k * 2 * PI / 36, cx = centre.x + Math.cos(a) * r, cz = centre.z + Math.sin(a) * r;
    for (let yk = 0; yk < 8; yk++) { const yaw = yk * PI / 4, c = Math.cos(yaw), s = Math.sin(yaw), W = (x, z) => ({ x: cx + x * c + z * s, z: cz - x * s + z * c }); info.tried++; let bad = false;
      for (const b of boxes) if (rectGap(cx, cz, yaw, R, b) < GAP + .05) { bad = true; why('box ' + b[4]); break; } if (bad) continue;
      for (const o of obsC) { const dx = o[0] - cx, dz = o[1] - cz, lx = dx * c - dz * s, lz = dx * s + dz * c; if (hyp(Math.max(R.x0 - lx, 0, lx - R.x1), Math.max(R.z0 - lz, 0, lz - R.z1)) < o[2] + GAP) { bad = true; why(String(o[3]).replace(/[0-9]+/g, '')); break; } } if (bad) continue;
      let lo = 1e9, hi = -1e9; for (const p of fp) { const w = W(p[0], p[1]), h = H(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (lo < 1.05 || hi - lo > .45 || inYard(w.x, w.z)) { bad = true; why(lo < 1.05 ? 'sea' : hi - lo > .45 ? 'slope' : 'yard'); break; } } if (bad) continue;
      const sc = r + (hi - lo) * 6; if (!best || sc < best.sc) best = { sc, x: cx, z: cz, yaw, lo, hi, r }; } }
    if (best && r > best.r + 1.5) break; }
  info.pick = best; return { best, info };
}

/* ------------------------------------------------ the world ------------------------------------------------ */
const W3 = { grp: null, bench: null, site: null }, FIX = {}, TL = {};
const CRAB = { grp: null, model: null, mixer: null, act: null, x: 0, z: 0, y: 0, yaw: 0, go: false, back: false, tx: 0, tz: 0, tyaw: 0, ks: 1.6, ready: false, wait: false, sh: {}, walking: false, box: null, rd: .6 };
const ARM = { post: null, boom: null, wrist: null, MOUNT: [0, .99, -.26] };
const DM = { hand: null, handT: null, v: 1.25, held: null, heldOff: null, tool: null, dirQ: null, dirQT: null };
const TOOLS = ['probe', 'grip', 'driver', 'scoop', 'tamper'], BAY = { grip: ['l', .29, .76, .25], probe: ['l', .29, .76, .06], scoop: ['l', .29, .76, -.13], driver: ['r', -.29, .76, .25], tamper: ['r', -.29, .76, .06] }, TLEN = { probe: .38, grip: .2, driver: .2, scoop: .22, tamper: .3 };
const S2W = (x, y, z) => { const v = new T.Vector3(x, y, z); W3.site.updateMatrixWorld(true); return v.applyMatrix4(W3.site.matrixWorld); };
const P2W = (c) => S2W(c[0], V.sbase + c[2], -c[1]);   /* a blueprint point (x, y, z above the levelled ground) in the world */
const siteQ = q => { const r = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), V.syaw); return q ? r.multiply(q) : r; };
const yawQ = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a);
const dirW = d => new T.Vector3(d[0], d[2], -d[1]).applyQuaternion(siteQ()).normalize();
/* where a piece belongs: its final pose, or (frame pieces) its pose with the frame turned to angle a about its pivot */
function poseOf(id, a) { const P = PCS[id], Fr = P.frame && FRAMES[P.frame]; let c = P.c, q = bpQ(P.rpy);
  if (Fr && a) { const r = rotX([0, c[1] - Fr.P[0], c[2] - Fr.P[1]], a); c = [c[0], r[1] + Fr.P[0], r[2] + Fr.P[1]]; q = bpQ([a, 0, 0]).multiply(q); }
  let qq = siteQ(q); if (P.dir) { let d = P.dir; if (Fr && a) d = rotX(d, a); const dw = dirW(d), ax = new T.Vector3(1, 0, 0).applyQuaternion(qq); if (ax.dot(dw) < 0) qq.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), PI)); }
  return { p: P2W(c), q: qq }; }
function screwDirW(id, a) { const P = PCS[id], Fr = P.frame && FRAMES[P.frame]; let d = P.dir || [0, 0, -1]; if (Fr && a) d = rotX(d, a); return dirW(d); }

function buildBench(g) {   /* the finished crab workbench (as store_build.js draws it), for where the camp's work goes on */
  const add = (p, kind) => { const L = p.LWT_m; const o = mkPiece('store3_bench_' + p.id, woodGeo(L[0], L[1], L[2], kind)); const c = bp(p.centre_m); o.position.set(c.x, c.y, c.z); o.quaternion.copy(bpQ(p.roll_pitch_yaw_deg)); g.add(o); };
  for (const p of FBP.pieces) if (p.kind !== 'wood screw' && !/bed|fill|key/.test(p.id) && p.centre_m[2] > 0) add(p, 'scaffold');
  for (const p of ABP.pieces) if (p.kind !== 'wood screw') add(p, /board/.test(p.id) ? 'scaffold' : 'pine');
}
function pieceGeo(P) {
  if (P.screw) return mkScrewGeo(P.L, P.W / 2);
  if (/^base/.test(P.id)) { const g = woodGeo(P.L, P.W, P.T, 'stone'); return g; }
  if (/^roofP\d$/.test(P.id)) { const a = new Acc(); a.box(P.L, P.W, P.T, 0, 0, 0, (c, n) => n.z > .5 ? (Math.abs(c.x) > P.L / 2 - .03 || Math.abs(c.y) > P.W / 2 - .03 ? 'steel' : 'solar') : 'steel'); a.box(P.L - .06, .004, .002, 0, 0, P.T / 2 + .001, 'steelD'); return a.mesh('panel'); }
  if (/^(shoe|bracket)/.test(P.id)) { const a = new Acc(); for (const b of P.boxes) { const d = b[0], c = b[1], o = [c[0] - (P.c[0]), c[1] - P.c[1], c[2] + DZ - P.c[2]]; a.box(d[0], d[1], d[2], o[0], o[1], o[2], 'iron'); } return a.mesh('shoe'); }
  if (/^plate|^nut/.test(P.id)) return woodGeo(P.L, P.W, P.T, 'steel');
  return woodGeo(P.L, P.W, P.T, /cleat/.test(P.id) ? 'pine' : 'scaffold');
}
function buildPieces() { for (const id in PCS) { const P = PCS[id]; P.root = mkPiece('store3_' + id, pieceGeo(P)); P.root.visible = false; W3.grp.add(P.root); } }
/* a frame piece's flat pose moved sideways by dx along x (the laid-out posts lie beside the footprint on the run-out bearers) */
function flatPoseAt(id, dx) { const P = PCS[id], f = poseOf(id, FRAMES[P.frame].flat), d = dirW([1, 0, 0]).multiplyScalar(dx); f.p.add(d); return f; }
function layOut() {
  for (const id in LAY.posts) { const P = PCS[id], f = flatPoseAt(id, LAY.posts[id] - P.c[0]); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.root.visible = true; P.state = 'laydown'; }
  for (const id in LAY.headers) { const P = PCS[id], xy = LAY.headers[id], f = poseOf(id, FRAMES[P.frame].flat); P.root.position.copy(P2W([xy[0], xy[1], P.T / 2])); P.root.quaternion.copy(f.q); P.root.visible = true; P.state = 'laydown'; }
  V.trayN = { L: 0, R: 0 };
  for (const id in PCS) { const P = PCS[id]; if (P.root.visible || /^(base|bolt|plate)/.test(id)) continue; P.state = 'tray'; P.tray = P.c[0] < 1 ? 'L' : 'R'; V.trayN[P.tray]++; }
  /* each block with its bolt (up through it from below) and plate under it: fitted at the camp saw where the block was drilled; one rigid set from here on */
  for (const k of K4) { const B = PCS['base' + k]; B.root.visible = true; B.state = 'collector'; for (const id of ['bolt' + k, 'plate' + k]) { const o = PCS[id], f = poseOf(id), fb = poseOf(B.id); o.root.visible = true; o.state = 'on block';
    const m = new T.Matrix4().compose(fb.p, fb.q, new T.Vector3(1, 1, 1)).invert().multiply(new T.Matrix4().compose(f.p, f.q, new T.Vector3(1, 1, 1))); m.decompose(o.root.position, o.root.quaternion, new T.Vector3()); B.root.add(o.root); } }
}
const trayOf = P => FIX['tray' + P.tray];
function buildSite() {
  const g = W3.site;
  g.add(part('store3_pad', a => { a.box(3.6, .5, 4.6, 1, V.sbase - .25, -1.45, p => hash3(Math.round(p.x * 9), 0, Math.round(p.z * 9)) < .5 ? 'pad' : 'dirt'); }));
  FIX.dun = DUN.map((d, i) => { const L = DUNX[1] - DUNX[0], o = part('store3_dunnage' + i, a => a.box(L, .02, .12, 0, .01, 0, 'wood')); o.position.copy(P2W([(DUNX[0] + DUNX[1]) / 2, d.y, 0])); o.quaternion.copy(siteQ()); W3.grp.add(o); return o; });
  for (const s of ['L', 'R']) { const t = FIX['tray' + s] = group('store3_tray' + s, W3.grp); t.add(part('store3_tray' + s + '_m', a => { a.box(.5, .02, .36, 0, .01, 0, 'red'); for (const sd of [-1, 1]) { a.box(.5, .08, .01, 0, .04, sd * .175, 'red'); a.box(.01, .08, .36, sd * .245, .04, 0, 'red'); }
    for (let i = 0; i < 14; i++) a.box(.06, .015, .03, -.2 + (i % 7) * .065, .03, -.1 + Math.floor(i / 7) * .2, i < 4 ? 'iron' : 'steel'); }));
    const xy = LAY['tray' + s]; t.position.copy(P2W([xy[0], xy[1], 0])); t.quaternion.copy(siteQ()); }
  FIX.tub = group('store3_gravel_tub', W3.grp); FIX.tub.add(part('store3_tub_m', a => { a.cyl(.26, .22, .3, 14, 0, .15, 0, 'iron'); a.cyl(.24, .24, .02, 14, 0, .28, 0, 'gravel'); })); FIX.tub.position.copy(P2W([LAY.tub[0], LAY.tub[1], 0]));
  FIX.pocket = {}; FIX.heap = {}; FIX.bed = {};
  for (const k of K4) { const C = CORN[k];
    const pk = part('store3_pocket_' + k, a => a.box(.55, .004, .55, 0, .002, 0, 'dirtD')); pk.position.copy(P2W([C.x, C.y, 0])); pk.quaternion.copy(siteQ()); pk.visible = false; W3.grp.add(pk); FIX.pocket[k] = pk;
    const bd = part('store3_gravelbed_' + k, a => a.box(.55, .05, .55, 0, -.025, 0, p => hash3(Math.round(p.x * 40), 7, Math.round(p.z * 40)) < .5 ? 'gravel' : 'gravel2')); bd.position.copy(P2W([C.x, C.y, -.188])); bd.quaternion.copy(siteQ()); bd.visible = false; W3.grp.add(bd); FIX.bed[k] = bd;
    const hp = part('store3_heap_' + k, a => { a.cyl(.05, .32, .3, 12, 0, .15, 0, p => hash3(Math.round(p.x * 30), 3, Math.round(p.z * 30)) < .5 ? 'dirt' : 'dirt2'); }); hp.position.copy(P2W([HEAPS[k][0], HEAPS[k][1], 0])); hp.scale.set(1, .001, 1); hp.visible = false; W3.grp.add(hp); FIX.heap[k] = hp; }
  V.vol = { pocket: .55 * .55 * .238, gravel: .55 * .55 * .05, back: (.55 * .55 - .4 * .4) * .188 };
  /* the plank skid: two rails 2.1 m long on cross cleats (about 10 kg), its top end hooks over the collector's bed edge */
  FIX.skid = mkPiece('store3_skid', (() => { const a = new Acc(); for (const s of [-1, 1]) a.box(2.1, .04, .12, 0, 0, s * .13, 'pine'); for (const x of [-.9, 0, .9]) a.box(.06, .03, .38, x, -.035, 0, 'wood'); a.box(.05, .08, .38, 1.03, -.05, 0, 'iron'); return a.mesh('skid'); })());
  W3.grp.add(FIX.skid);
  buildStation();
}
/* ------------------------------------------------ the A-frame (one), the winch (fixed), the ground screws ------------------------------------------------ */
const ROPES = [];
function rope(name, col, r) { const mat = new T.MeshStandardMaterial({ color: PAL[col || 'rope'], roughness: .9 }); const o = { name: 'store3_rope_' + name, mat, r: r || .009, a: null, b: null, pts: null, segs: [] }; o.m = { set visible(v) { if (!v) { o.a = o.b = null; LIROPE.draw(T, o, null, W3.grp, mat, o.r); } }, get visible() { return !!o.a; } }; ROPES.push(o); return o; }
/* a rope is given its two ends; rope.js lays it between them every tick, bending over any solid in the way (visible contact points) */
function setRope(o, a, b) { if (!a || !b || a.distanceTo(b) < 1e-4) { o.a = o.b = null; LIROPE.draw(T, o, null, W3.grp, o.mat, o.r); return; } o.a = a.clone(); o.b = b.clone(); }
const OBBC = new Map();
function solidObbs() { const out = [], roots = []; for (const id in PCS) if (PCS[id].root && PCS[id].root.visible) roots.push([id, PCS[id].root]); for (const n in AF.pc) roots.push(['af_' + n, AF.pc[n].root]); roots.push(['winch', AF.wh], ['skid', FIX.skid], ['trayL', FIX.trayL], ['trayR', FIX.trayR]); if (FIX.shv) FIX.shv.forEach((x, i) => roots.push(['sheave' + i, x.g])); if (FIX.snatch) roots.push(['snatch', FIX.snatch]); if (FIX.craneStand) roots.push(['craneStand', FIX.craneStand]); if (FIX.rack) FIX.rack.forEach((g, j) => roots.push(['rack' + j, g])); if (FIX.hbeam) roots.push(['hbeam', FIX.hbeam]); if (FIX.trolley) roots.push(['trolley', FIX.trolley]); if (FIX.jib) roots.push(['jib', FIX.jib]); if (FIX.tres) FIX.tres.forEach((g, j) => roots.push(['trestle' + j, g])); if (FIX.plank) roots.push(['plank', FIX.plank]); if (FIX.stops) FIX.stops.forEach((g, j) => roots.push(['stop' + j, g]));
  for (const [nm, r] of roots) { if (!r || !r.visible) continue; r.updateMatrixWorld(true); r.traverse(m => { if (!m.isMesh || !m.visible) return; let c = OBBC.get(m); if (!c || !c.M.equals(m.matrixWorld)) { c = LIROPE.obb(T, m, nm, r); if (!c) return; OBBC.set(m, c); } out.push(c); }); }
  if (CRAB.box && CRAB.grp) { CRAB.grp.updateMatrixWorld(true); out.push(LIROPE.boxObb(T, CRAB.box.clone().expandByScalar(-.03), CRAB.grp.matrixWorld, 'crab body')); }
  if (COL.box && COL.grp) { COL.grp.updateMatrixWorld(true); out.push(LIROPE.boxObb(T, COL.box.clone().expandByScalar(-.03), COL.grp.matrixWorld, 'collector body')); }
  const g = new T.Box3(new T.Vector3(-8, V.sbase - 1, -8), new T.Vector3(8, V.sbase - .01, 8)); W3.site.updateMatrixWorld(true); const gm = new T.Matrix4().makeTranslation(W3.site.getWorldPosition(new T.Vector3()).x, 0, W3.site.getWorldPosition(new T.Vector3()).z); out.push(LIROPE.boxObb(T, g, gm, 'ground'));
  return out.filter(Boolean); }
/* every tick: lay each rope round the solids, draw it, then check the drawn rope (owner: no rope through anything, 1 cm) */
function ropeTick() { const live = ROPES.filter(o => o.a); if (!live.length) return; const ob = solidObbs(); V.ropeTicks = (V.ropeTicks || 0) + 1;
  for (const o of live) { const pts = LIROPE.route(T, o.a, o.b, ob, { r: o.r + .003, depth: 10 }); o.pts = pts; LIROPE.draw(T, o, pts, W3.grp, o.mat, o.r);
    for (const c of pts.contacts) { const k = o.name.replace('store3_rope_', '') + ' over ' + c.on; V.ropeWraps = V.ropeWraps || {}; V.ropeWraps[k] = (V.ropeWraps[k] || 0) + 1; }
    if (V.started) { const r = LIROPE.check(T, pts, ob, .01); V.ropeChecks = (V.ropeChecks || 0) + 1; if (r.worst > (V.ropeWorst || 0)) { V.ropeWorst = r.worst; } if (r.hits) { V.ropeHits = (V.ropeHits || 0) + 1; if (!V.ropeWhat) V.ropeWhat = o.name + ' through ' + r.what + ' ' + (r.worst * 100).toFixed(1) + ' cm, step ' + V.stepNo + ' ' + V.say.slice(0, 60); } } } }
function mkGroundScrew(name) { const g = group('store3_gs_' + name, null); g.add(part('store3_gs_' + name + '_m', a => { a.cyl(.02, .02, .9, 8, 0, -.4, 0, 'steelD'); for (let i = 0; i < 6; i++) a.cyl(.07, .07, .006, 12, 0, -.8 + i * .12, 0, 'steel'); a.cyl(.04, .04, .05, 10, 0, .03, 0, 'yellow'); a.box(.09, .016, .016, 0, .08, 0, 'iron'); })); return g; }
const LEGLEN = Math.hypot(1.5, AH);
const AF = { at: 'R', ang: -90, mode: 'pivot', pc: {}, reeved: true, backOn: false, hookAt: null, state: 'lying' };
const lineQ = (a, b) => new T.Quaternion().setFromUnitVectors(dirW([1, 0, 0]), b.clone().sub(a).normalize()).multiply(siteQ());
function buildStation() {
  FIX.gs = {}; const keys = ['W', 'GA', 'GB', 'GC', 'A1', 'A2', 'A3'];
  keys.forEach((k, i) => { const g = mkGroundScrew(k); W3.grp.add(g); const rp = P2W([LAY.rack[0] + .15 * i, LAY.rack[1], .07]); g.position.copy(rp).add(new T.Vector3(0, 0, 0)); g.quaternion.copy(siteQ(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PI / 2)));
    /* lying on the rack: the screw's axis along -y, its head toward the front */ g.position.copy(P2W([LAY.rack[0] + .15 * i, LAY.rack[1] + .4, .07])); FIX.gs[k] = { g, key: k, x: null, y: null, state: 'rack', rack: i }; });
  /* the A-frame's pieces: two legs (foot pad at the foot end), the cross bar, the head fitting with its sheave */
  const pole = (L, r0, r1) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r0, L, 8), MAT.clone()); m.material.vertexColors = false; m.material.color = new T.Color(PAL.pole).convertSRGBToLinear(); m.castShadow = true; m.rotation.z = -PI / 2; return m; };
  for (const s of ['L', 'R']) { const r = new T.Group(); r.name = 'store3_af_leg' + s; const m = pole(LEGLEN, .055, .045); m.name = 'store3_af_leg' + s + '_m'; r.add(m); r.add(part('store3_af_pad' + s, a => a.box(.16, .16, .03, -LEGLEN / 2, 0, 0, 'iron'))); W3.grp.add(r); AF.pc['leg' + s] = { root: r, state: 'on', mass: 13.5 }; }
  { const r = new T.Group(); r.name = 'store3_af_bar'; const m = pole(1.85, .035, .035); m.name = 'store3_af_bar_m'; r.add(m); W3.grp.add(r); AF.pc.bar = { root: r, state: 'on', mass: 3.6 }; }
  { const r = new T.Group(); r.name = 'store3_af_head'; r.add(part('store3_af_head_m', a => { a.box(.16, .12, .14, 0, 0, 0, 'iron'); a.cyl(.09, .09, .04, 16, 0, 0, 0, 'steel', 'x'); })); W3.grp.add(r); AF.pc.head = { root: r, state: 'on', mass: 4 }; }
  AF.back = rope('backguy', 'rope', .008); AF.hookRope = rope('hook', 'ropeD', .01); AF.legRope = rope('lead', 'ropeD', .01); AF.groundRope = rope('ground', 'ropeD', .01);
  /* the winch head on its skid (drum, positive brake: red band = holding, drive dock with angled guides and a sliding sleeve), turned so its dock faces the store */
  const W = AF.W = { drive: false, brake: true, docked: false, spin: 0, wound: 0, sleeve: 0 };
  const wh = group('store3_winch', W3.grp); wh.position.copy(P2W([WINCH[0], WINCH[1], 0])); wh.quaternion.copy(siteQ(yawQ(PI)));
  wh.add(part('store3_winch_skid', a => { a.box(.8, .06, .5, 0, .03, 0, 'iron'); a.box(.08, .4, .08, -.22, .26, .18, 'iron'); a.box(.08, .4, .08, -.22, .26, -.18, 'iron'); a.box(.08, .4, .08, .1, .26, .18, 'iron'); a.box(.08, .4, .08, .1, .26, -.18, 'iron');
    a.box(.16, .2, .3, .26, .3, 0, 'yellow'); a.box(.1, .03, .14, .38, .3, .1, 'steelD', 0, .5); a.box(.1, .03, .14, .38, .3, -.1, 'steelD', 0, -.5); a.cyl(.025, .025, .08, 10, .38, .3, 0, 'steel', 'x'); a.box(.06, .05, .12, -.38, .03, 0, 'steel'); }));
  const drum = group('store3_winch_drum', wh); drum.position.set(-.06, .42, 0); drum.add(part('store3_winch_drum_m', a => { a.cyl(.12, .12, .3, 16, 0, 0, 0, 'ropeD', 'z'); a.cyl(.17, .17, .02, 16, 0, 0, .16, 'steel', 'z'); a.cyl(.17, .17, .02, 16, 0, 0, -.16, 'steel', 'z'); a.box(.02, .3, .02, .12, 0, 0, 'steelD'); }));
  const brake = new T.Mesh(new T.CylinderGeometry(.18, .18, .03, 16), new T.MeshStandardMaterial({ color: PAL.brakeOn })); brake.name = 'store3_winch_brake'; brake.rotation.x = PI / 2; brake.position.set(-.06, .42, .19); wh.add(brake);
  const sleeve = part('store3_winch_sleeve', a => a.cyl(.04, .04, .07, 10, 0, 0, 0, 'yellow', 'x')); sleeve.position.set(.38, .3, 0); wh.add(sleeve);
  Object.assign(AF, { wh, drum, brake, sleeve });
  AF.at = 'R'; AF.ang = STN.R.lying; AF.state = 'lying'; AF.backOn = false; poseAF();
}
/* A-frame geometry in blueprint coordinates: feet, head, bar ends, the crab's grip point on the left leg */
function stnOf(at) { const S = STN[at]; return { o: S.o || [1, S.feet], u: S.u || [1, 0], n: S.n || [0, 1] }; }
function afBp(at, ang) { const F = stnOf(at), a = rad(ang), hz = Math.max(AH * Math.cos(a), .07), sa = AH * Math.sin(a); const head = [F.o[0] - F.n[0] * sa, F.o[1] - F.n[1] * sa, hz], fL = [F.o[0] - 1.5 * F.u[0], F.o[1] - 1.5 * F.u[1], .03], fR = [F.o[0] + 1.5 * F.u[0], F.o[1] + 1.5 * F.u[1], .03];
  const lerp = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), mid = lerp(fL, fR, .5), upv = head.map((v, i) => v - mid[i]), ul = Math.hypot(...upv), up = upv.map(v => v / ul), jd = [F.n[0] * Math.cos(a), F.n[1] * Math.cos(a), Math.sin(a)];
  return { head, fL, fR, bL: lerp(fL, head, BARF), bR: lerp(fR, head, BARF), grip: lerp(fL, head, GRIPF), up, jd }; }
function afPoseOf(name, at, ang) { const g = afBp(at, ang), W = c => P2W(c);
  if (name === 'legL' || name === 'legR') { const f = W(name === 'legL' ? g.fL : g.fR), h = W(g.head); return { p: f.clone().add(h).multiplyScalar(.5), q: lineQ(f, h) }; }
  if (name === 'bar') { const a = W(g.bL), b = W(g.bR); return { p: a.clone().add(b).multiplyScalar(.5), q: lineQ(a, b) }; }
  return { p: W(g.head), q: stnOf(at).u[0] ? siteQ() : siteQ(bpQ([0, 0, 90])) }; }
function poseAF() { if (!AF.pc.head) return;
  for (const n in AF.pc) { const pc = AF.pc[n]; if (pc.state !== 'on') continue; const f = afPoseOf(n, AF.at, AF.ang); pc.root.position.copy(f.p); pc.root.quaternion.copy(f.q); }
  const W = AF.W; if (W.drive) { if (W.brake) { V.brakeBad++; V.brakeWhat = 'drive running with brake on'; } }
  if (!W.drive) { V.brakeChecks++; if (!W.brake) { V.brakeBad++; V.brakeWhat = 'drive stopped, brake off'; } }
  AF.brake.material.color.setHex(W.brake ? PAL.brakeOn : PAL.brakeOff); AF.drum.rotation.z = -W.wound / .12; AF.sleeve.position.x = .38 + .04 * W.sleeve;
  const g = afBp(AF.at, AF.ang), head = P2W(g.head), footR = P2W([g.fR[0], g.fR[1], .06]), lead = AF.wh.localToWorld(new T.Vector3(-.4, .05, 0));
  const reeved = AF.reeved && AF.mode === 'pivot'; setRope(AF.groundRope, reeved ? lead : null, footR); setRope(AF.legRope, reeved ? footR : null, head);
  if (AF.backOn && AF.mode === 'pivot') { const S = STN[AF.at], bA = P2W([S.back[0], S.back[1], .08]), full = P2W(afBp(AF.at, S.erect).head).distanceTo(bA), d = head.distanceTo(bA);
    if (d > full - .02) setRope(AF.back, head, bA); else { const mid = head.clone().lerp(bA, .5); mid.y = Math.max(V.sbase + .03, mid.y - Math.sqrt(Math.max(0, full * full - d * d)) / 2); setRope(AF.back, head, mid); } }
  else setRope(AF.back, null, null);
  if (FIX.hbeamOn && AF.reeveT) { const tw = AF.reeveT === 'hand' ? tipW() : trolleyW(); setRope(FIX.trolRope, reeved ? head : null, tw); setRope(AF.hookRope, reeved && AF.hookAt ? tw : null, AF.hookAt || null); }
  else setRope(AF.hookRope, reeved && AF.hookAt ? head : null, AF.hookAt || null);
}
const headW = () => P2W(afBp(AF.at, AF.ang).head);
const legGripW = () => P2W(afBp(AF.at, AF.ang).grip);

/* ------------------------------------------------ robots (store_build.js's crab, the collector left out) ------------------------------------------------ */
function b64buf(b64) { const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); return buf.buffer; }
const BODY = ['chassis', 'shell_l', 'shell_r', 'head', 'lamp', 'lamp_dome', 'hopper'];
function loadCrab() {
  if (CRAB.wait) return; CRAB.wait = true;
  const done = () => { try { if (CRAB.model) return; const b64 = root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]; if (!b64 || !T.GLTFLoader) { V.failed = 'the crab model file did not load'; return; }
    new T.GLTFLoader().parse(b64buf(b64), '', gl => { const m = gl.scene; m.name = 'store3_crab_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material && o.material.name === 'Glow') { o.material = o.material.clone(); if (o.material.emissive) o.material.emissive.setRGB(0, 0, 0); o.material.emissiveIntensity = 0; } });
      m.scale.setScalar(CRAB.ks); const g = CRAB.grp = new T.Group(); g.name = 'store3_crab'; g.add(m); CRAB.model = m; W3.grp.add(g); CRAB.mixer = new T.AnimationMixer(m); const clip = (gl.animations || []).find(c => c.name === 'walk'); if (clip) { CRAB.act = CRAB.mixer.clipAction(clip); CRAB.act.play(); }
      /* the crab's body box (its own axes) for the "nothing passes through the crab" check, and where its rear is (the rear PTO) */
      g.updateMatrixWorld(true); const bb = new T.Box3(); m.traverse(n => { if (n.isMesh && BODY.includes(n.name)) { const gg = n.geometry; if (!gg.boundingBox) gg.computeBoundingBox(); bb.union(gg.boundingBox.clone().applyMatrix4(n.matrixWorld)); } });
      if (bb.isEmpty()) bb.setFromObject(m); CRAB.box = bb; { const fb = new T.Box3(); m.traverse(n => { if (n.isMesh) { const gg = n.geometry; if (!gg.boundingBox) gg.computeBoundingBox(); fb.union(gg.boundingBox.clone().applyMatrix4(n.matrixWorld)); } }); CRAB.full = fb; } CRAB.rd = -bb.min.z;
      /* the little rear PTO: an output shaft low at the back, under the arm post (GIFT_MASTER_PLAN 7 Dec 15:45) */
      const pto = part('store3_crab_pto', a => { a.box(.14, .1, .06, 0, 0, .03, 'iron'); a.cyl(.022, .022, .08, 10, 0, 0, -.04, 'steel', 'z'); }); pto.position.set(0, .3, bb.min.z - .0); g.add(pto); CRAB.pto = pto;
      ARM.post = part('store3_arm_post', a => { a.cyl(.035, .045, .3, 10, 0, .15, 0, 'iron'); a.cyl(.06, .06, .05, 12, 0, .3, 0, 'yellow'); }); ARM.post.position.set(ARM.MOUNT[0], ARM.MOUNT[1] - .3, ARM.MOUNT[2]); g.add(ARM.post);
      ARM.boom = part('store3_arm_boom', a => { a.cyl(.03, .03, 1, 10, 0, 0, .5, 'yellow', 'z'); }); W3.grp.add(ARM.boom); ARM.wrist = part('store3_arm_wrist', a => { a.cyl(.04, .04, .06, 10, 0, 0, 0, 'iron'); }); W3.grp.add(ARM.wrist);
      buildShells(m); buildCrane(); CRAB.x = V.crabHome[0]; CRAB.z = V.crabHome[1]; CRAB.yaw = V.crabHome[2]; CRAB.ready = true; poseCrab(); }, e => { V.failed = 'the crab model did not parse'; ERR('crab', e); }); } catch (e) { ERR('crab', e); V.failed = 'the crab model did not load'; } };
  if (root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]) { done(); return; }
  const s = document.createElement('script'); s.src = 'assets/collector/world_robots/robot_' + CRAB_HASH + '_live.js'; s.onload = done; s.onerror = () => { V.failed = 'the crab model file is missing'; }; document.head.appendChild(s);
}
function buildShells(m) { for (const [side, name] of [['l', 'shell_l'], ['r', 'shell_r']]) { const sh = m.getObjectByName(name); if (!sh) continue; const g = sh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
  CRAB.sh[side] = { sh, p0: sh.position.clone(), q0: sh.quaternion.clone(), piv: new T.Vector3(sh.position.x, sh.position.y + bb.max.y, sh.position.z + bb.max.z), t: 0, tT: 0 }; } }
function poseShells(dt) { for (const k in CRAB.sh) { const s = CRAB.sh[k]; s.t = toward(s.t, s.tT, 1.6 * dt); const e = s.t * s.t * (3 - 2 * s.t), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 1.75 * e); s.sh.quaternion.copy(q).multiply(s.q0);
  const off = s.p0.clone().sub(s.piv).applyQuaternion(q); s.sh.position.copy(s.piv).add(off); } }
function crabL2W(x, y, z) { const s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw); return new T.Vector3(CRAB.x + z * s + x * c, CRAB.y + y, CRAB.z + z * c - x * s); }
const bayW = k => { const b = BAY[k]; return crabL2W(b[1], b[2], b[3]); };
const groundY = (x, z) => { if (W3.site) { const l = W3.site.worldToLocal(new T.Vector3(x, 0, z)); if (l.x > AREA.x0 && l.x < AREA.x1 && -l.z > AREA.y0 && -l.z < AREA.y1) return V.sbase; } return H(x, z); };
function poseCrab() { if (!CRAB.grp) return; CRAB.y = groundY(CRAB.x, CRAB.z) + .02; CRAB.grp.position.set(CRAB.x, CRAB.y, CRAB.z); CRAB.grp.rotation.y = CRAB.yaw; }
function drive(R, dt, v, turn) {
  R.walking = false; if (!R.go) return; const dx = R.tx - R.x, dz = R.tz - R.z, d = hyp(dx, dz);
  if (d > .03) { const want = Math.atan2(dx, dz), da = wrap((R.back ? want + PI : want) - R.yaw); R.walking = true; R.yaw += clamp(da, -turn * dt, turn * dt); if (Math.abs(da) < .12) { const ds = Math.min(d, v * dt); R.x += dx / d * ds; R.z += dz / d * ds; } }
  else { R.x = R.tx; R.z = R.tz; const da = wrap(R.tyaw - R.yaw); if (Math.abs(da) > .01) { R.walking = true; R.yaw += clamp(da, -turn * dt, turn * dt); } else { R.yaw = R.tyaw; R.go = false; } }
}
function crabStep(dt) { drive(CRAB, dt, CRAB.back ? .3 : .85, 1.7); if (CRAB.walking && CRAB.mixer) CRAB.mixer.update(dt * 1.6); }
function mountW() { return crabL2W(ARM.MOUNT[0], ARM.MOUNT[1], ARM.MOUNT[2]); }
function poseArm() {
  if (!ARM.boom) return; const A = mountW(), B = DM.hand, d = A.distanceTo(B);
  if (CR.fitted) { const u = B.clone().sub(A).normalize(), Lo = Math.min(1.0, d); CR.outer.position.copy(A); CR.outer.scale.set(1, 1, Lo); CR.outer.lookAt(B); CR.inner.position.copy(A).add(u.clone().multiplyScalar(Math.max(0, Lo - .08))); CR.inner.scale.set(1, 1, Math.max(.05, d - Lo + .08)); CR.inner.lookAt(B); CR.coupler.position.copy(B); }
  ARM.boom.position.copy(A); ARM.boom.scale.set(1, 1, Math.max(.01, d)); ARM.boom.lookAt(B); ARM.wrist.position.copy(B);
  const t = DM.tool && TL[DM.tool]; if (t) { t.grp.position.copy(B); t.grp.quaternion.copy(DM.dirQ); }
  if (DM.held && DM.heldOff) { const o = DM.held.root || DM.held; const m = new T.Matrix4().compose(B, DM.dirQ, new T.Vector3(1, 1, 1)).multiply(DM.heldOff); m.decompose(o.position, o.quaternion, new T.Vector3()); }
}
function stowPt() { return crabL2W(0, DM.held ? 1.95 : 1.45, .35); }   /* carrying, the arm rides high so what hangs from it clears the body */
function reachCheck() { if (!CRAB.ready || !V.started) return; const mw = mountW(); let d = DM.hand.distanceTo(mw);
  if (d > armMax() && DM.stow) { DM.hand.sub(mw).setLength(armMax()).add(mw); d = armMax(); } /* a stowing arm is pulled in with the body: it never trails past its reach */
  const rdesc = () => (V.phase || '') + ' step ' + V.stepNo + (DM.follow ? ' FOLLOW' : '') + (DM.stow ? ' STOW' : '') + ' held ' + (DM.held && DM.held.root ? DM.held.root.name : '-') + ' crab ' + bpOf(CRAB.grp) + ' mount ' + (() => { const l = W3.site.worldToLocal(mw.clone()); return l.y.toFixed(2); })() + ' hand ' + (() => { const l = W3.site.worldToLocal(DM.hand.clone()); return l.x.toFixed(2) + ',' + (-l.z).toFixed(2) + ',' + l.y.toFixed(2); })() + ' ' + V.say.slice(0, 70);
  if (d > armMax() + 1e-3) { V.rbs = V.rbs || {}; V.rbs[V.stepNo] = (V.rbs[V.stepNo] || 0) + 1; V.rfs = V.rfs || {}; if (!V.rfs[V.stepNo]) V.rfs[V.stepNo] = rdesc(); }
  if (d > armMax() + 1e-3 && !V.reachFirst) V.reachFirst = rdesc(); if (0) V.reachFirst = 'step ' + V.stepNo + ' held ' + (DM.held && DM.held.root ? DM.held.root.name : '-') + ' crab ' + bpOf(CRAB.grp) + ' hand ' + (() => { const l = W3.site.worldToLocal(DM.hand.clone()); return l.x.toFixed(2) + ',' + (-l.z).toFixed(2) + ',' + l.y.toFixed(2); })() + ' ' + V.say.slice(0, 60);
  if (d > V.reachMax) { V.reachMax = d; V.reachWhat = rdesc(); } if (d > armMax() + 1e-3) V.reachBad++;
  if (CR.fitted && DM.held && DM.held.root) { const kg = massOf(DM.held.root), id = DM.held.root.name.replace('store3_', ''), st = PCS[id] && PCS[id].state; if (kg && st !== 'push' && st !== 'drag') { const r = hyp(DM.hand.x - mw.x, DM.hand.z - mw.z), ok = allowKg(r); V.loadChecks = (V.loadChecks || 0) + 1; if (kg / ok > (V.loadMax ? V.loadMax.ratio : 0)) V.loadMax = { ratio: +(kg / ok).toFixed(3), kg, r: +r.toFixed(3), allow: ok, id }; if (kg > ok + 1e-6) { V.loadBad = (V.loadBad || 0) + 1; V.loadWhat = id + ' ' + kg + ' kg at ' + r.toFixed(2) + ' m'; } } }
  if (DM.held && DM.held.root) { const id = DM.held.root.name.replace('store3_', ''), m = (PCS[id] && PCS[id].mass) || (AF.pc[id.replace('af_', '')] && AF.pc[id.replace('af_', '')].mass) || (DM.held.root === FIX.skid ? 10 : DM.held.root.name.indexOf('gs_') >= 0 ? 6 : 0), M = DM.held.root.parent; const r = hyp(DM.hand.x - mountW().x, DM.hand.z - mountW().z);
    if (m && PCS[id] && PCS[id].state === 'drag') return; if (m * r > V.momMax.v) V.momMax = { v: m * r, id, kg: m, r }; if (/^(base|post)/.test(id) && PCS[id].state === 'grip') V.heavyGrip.push(id); } }
function tickHand(dt) { const D = DM; if (D.follow) { D.hand.copy(D.follow()); D.handT.copy(D.hand); reachCheck(); return; } const d = D.hand.distanceTo(D.handT), s = D.v * dt; if (d <= s) D.hand.copy(D.handT); else D.hand.lerp(D.handT, s / d); const a = D.dirQ.angleTo(D.dirQT); if (a > 1e-6) D.dirQ.rotateTowards(D.dirQT, 1.6 * dt); if (D.stow) D.handT.copy(stowPt()); reachCheck(); }
function buildTools() {
  TOOLS.forEach(k => { const r = group('store3_tool_' + k, W3.grp), L = TLEN[k];
    r.add(part('store3_tool_' + k + '_m', a => { a.cyl(.022, .022, .05, 10, 0, -.025, 0, 'iron'); if (k === 'probe') { a.cyl(.008, .008, L - .06, 8, 0, -.05 - (L - .06) / 2, 0, 'steel'); a.cyl(.008, .001, .02, 8, 0, -L + .01, 0, 'red'); }
      if (k === 'grip') { a.box(.06, .05, .05, 0, -.075, 0, 'yellow'); a.box(.012, .1, .05, -.04, -.15, 0, 'steelD'); a.box(.012, .1, .05, .04, -.15, 0, 'steelD'); }
      if (k === 'driver') { a.cyl(.026, .026, .1, 10, 0, -.1, 0, 'blue'); a.cyl(.007, .007, .05, 8, 0, -.175, 0, 'steel'); }
      if (k === 'scoop') { a.cyl(.012, .012, .1, 8, 0, -.08, 0, 'steelD'); a.box(.16, .08, .16, 0, -.17, 0, 'steel'); }
      if (k === 'tamper') { a.cyl(.012, .012, .22, 8, 0, -.14, 0, 'steelD'); a.box(.16, .04, .16, 0, -.27, 0, 'iron'); } }));
    TL[k] = { grp: r, at: 'shell' }; });
}

/* ------------------------------------------------ the collector (store_build.js's): carries the blocks, the skid, and the A-frame when it moves ------------------------------------------------ */
const COL = { grp: null, model: null, x: 0, z: 0, y: 0, yaw: 0, go: false, back: false, tx: 0, tz: 0, tyaw: 0, ks: 1.6, ready: false, wait: false, cargo: new Map(), v: .6, walking: false, box: null };
const CB = { BY: 1.02 };
const colQ = () => yawQ(COL.yaw);
function colW(lp) { const c = Math.cos(COL.yaw), s = Math.sin(COL.yaw); return new T.Vector3(COL.x + lp.x * c + lp.z * s, COL.y + lp.y, COL.z - lp.x * s + lp.z * c); }
function colL(wp) { const c = Math.cos(COL.yaw), s = Math.sin(COL.yaw), dx = wp.x - COL.x, dz = wp.z - COL.z; return new T.Vector3(dx * c - dz * s, wp.y - COL.y, dx * s + dz * c); }
function toCargo(obj, wp, wq) { obj.position.copy(wp); obj.quaternion.copy(wq); COL.cargo.set(obj, { lp: colL(wp), lq: colQ().invert().multiply(wq) }); }
function poseCargo() { const q = colQ(); for (const [o, c] of COL.cargo) { o.position.copy(colW(c.lp)); o.quaternion.copy(q).multiply(c.lq); } }
const BLOCKZ = { RR: -.6, FR: -.2, FL: .2, RL: .6 };   /* each block's place along the bed (collector local z) */
function loadCargo() {   /* as it left camp: the four blocks in a row on the bed's right half, the skid on top of them */
  for (const k of K4) { const B = PCS['base' + k]; toCargo(B.root, colW(new T.Vector3(.22, CB.BY + .12, BLOCKZ[k])), colQ()); }
  { const b = skidBedPose('RR'); toCargo(FIX.skid, b.p, b.q); }   /* across the bed over the first block to go, its end toward the crab */ FIX.skid.visible = true; FIX.skidAt = 'collector';
}
function loadCollector() {
  if (COL.wait) return; COL.wait = true;
  const done = () => { try { const b64 = root.LI_COLLECTOR_LIVE_B64; if (!b64 || !T.GLTFLoader) { V.failed = 'the collector model file did not load'; return; }
    new T.GLTFLoader().parse(b64buf(b64), '', gl => { const m = gl.scene; m.name = 'store3_col_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; });
      m.scale.setScalar(COL.ks); const g = COL.grp = new T.Group(); g.name = 'store3_collector'; g.add(m); COL.model = m; W3.grp.add(g); g.add(part('store3_col_bed', a => { a.box(.9, .04, 1.5, 0, CB.BY - .02, -.05, 'wood'); }));
      g.updateMatrixWorld(true); const bb = new T.Box3(); m.traverse(n => { if (n.isMesh) { const gg = n.geometry; if (!gg.boundingBox) gg.computeBoundingBox(); bb.union(gg.boundingBox.clone().applyMatrix4(n.matrixWorld)); } }); COL.box = bb;
      const s = S(LAY3.colPark[0], LAY3.colPark[1], FACE.px); COL.x = s[0]; COL.z = s[1]; COL.yaw = s[2]; COL.ready = true; poseCol(); poseCargo(); }, e => { V.failed = 'the collector model did not parse'; ERR('col', e); }); } catch (e) { ERR('col', e); V.failed = 'the collector model did not load'; } };
  if (root.LI_COLLECTOR_LIVE_B64) { done(); return; }
  const s = document.createElement('script'); s.src = 'assets/collector/collector_live_b64.js'; s.onload = done; s.onerror = () => { V.failed = 'the collector model file is missing'; }; document.head.appendChild(s);
}
function poseCol() { if (!COL.grp) return; COL.y = groundY(COL.x, COL.z) + .02; COL.grp.position.set(COL.x, COL.y, COL.z); COL.grp.rotation.y = COL.yaw; }
function colStep(dt) { drive(COL, dt, COL.back ? .35 : COL.v, 1.0); }
/* the collector drives a list of site points (straight legs, turning on the spot at each), ending facing `face`; `back` = in reverse */
function* colGo(pts, face, back) { for (let i = 0; i < pts.length; i++) { const s = S(pts[i][0], pts[i][1], 0), last = i === pts.length - 1; let f;
  if (last && face !== undefined) f = face; else { const p0 = colXY(), d = [pts[i][0] - p0[0], pts[i][1] - p0[1]]; f = Math.abs(d[0]) > Math.abs(d[1]) ? (d[0] > 0 ? FACE.px : FACE.nx) : (d[1] > 0 ? FACE.py : FACE.ny); if (back) f += PI; }
  COL.back = !!back; COL.go = true; COL.tx = s[0]; COL.tz = s[1]; COL.tyaw = f + V.syaw; yield until(() => !COL.go); } COL.back = false; }
function colXY() { const l = W3.site.worldToLocal(new T.Vector3(COL.x, 0, COL.z)); return [l.x, -l.z]; }

/* ------------------------------------------------ the script: generators of physical acts (store_build.js's), each waits until it has happened ------------------------------------------------ */
const Q = { gen: null, wait: null }, until = f => ({ f });
function* wait(s) { let t = 0; yield until(dt => (t += dt) >= s); }
function* hand(p, v) { if (CR.fitted && V.started) { const m = mountW(), hz = W3.site.worldToLocal(p.clone()).y - V.sbase, r = hyp(p.x - m.x, p.z - m.z); if ((hz > HIGH || r > PARK) && CR.out < 1) { V.highActs = (V.highActs || 0) + 1; yield* outriggers(true); } } if (CR.fitted && !DM.held && CRAB.ready && V.started) { const q = inReach(p); if (q !== p) { V.clamps = V.clamps || []; if (V.clamps.length < 40) V.clamps.push(+(p.distanceTo(q) * 100).toFixed(1) + ' cm ' + V.say.slice(0, 50)); p = q; } } DM.stow = false; V.lastHand = (new Error().stack || '').split('\n').slice(2, 5).map(l => l.trim().split(' ')[1]).join('<'); DM.follow = null; DM.handT.copy(p); DM.v = v || 1.25; yield until(() => DM.hand.distanceTo(DM.handT) < 1e-4); }
function* turnTo(q) { DM.dirQT.copy(q); yield until(() => DM.dirQ.angleTo(DM.dirQT) < 1e-4); DM.dirQ.copy(DM.dirQT); }
function* stow() { if (DM.held && !DM.stow) { const sp = stowPt(); if (DM.hand.y < sp.y - .01) yield* hand(new T.Vector3(DM.hand.x, sp.y, DM.hand.z)); }   /* a held piece goes straight up first, then in over the body */
  DM.follow = null; DM.stow = true; DM.v = 1.4; yield until(() => DM.hand.distanceTo(stowPt()) < .02); }
const S = (x, y, f) => { const w = P2W([x, y, 0]); return [w.x, w.z, (f === undefined ? 0 : f) + V.syaw]; };
const FACE = { px: PI / 2, nx: -PI / 2, py: PI, ny: 0 };   /* crab yaw (site frame) facing blueprint +x / -x / +y / -y */
function siteXY() { const l = W3.site.worldToLocal(new T.Vector3(CRAB.x, 0, CRAB.z)); return [l.x, -l.z]; }
function* walkTo(x, y, face, back, keep) { if (!keep) yield* stow(); if (CR.out > 0 || CR.outT > 0) yield* outriggers(false); const s = S(x, y, face); CRAB.back = !!back; CRAB.go = true; CRAB.tx = s[0]; CRAB.tz = s[1]; CRAB.tyaw = s[2]; yield until(() => !CRAB.go); CRAB.back = false; }
/* each leg of a walk: the crab first turns to face along it, walks, and at the end turns to the wanted facing */
function* leg(x, y, face) { const h = siteXY(); if (hyp(x - h[0], y - h[1]) < .02) { if (face !== undefined) yield* walkTo(x, y, face); return; } const f = Math.abs(x - h[0]) > Math.abs(y - h[1]) ? (x > h[0] ? FACE.px : FACE.nx) : (y > h[1] ? FACE.py : FACE.ny); yield* walkTo(x, y, face === undefined ? f : face); }
/* the walk planner: along the side lanes, across in front of or behind both stations (or across the middle while nothing lies there) */
const sideOf = x => x < (V.sideX !== undefined ? V.sideX : 1) ? 'L' : 'R';
function* goTo(x, y, face) {
  const h = siteXY(), sA = sideOf(h[0]), sB = sideOf(x), lx = LANE[sA], tx = LANE[sB];
  if (hyp(x - h[0], y - h[1]) < .02) { yield* walkTo(x, y, face); return; }
  if (Math.abs(h[0] - lx) > .02) yield* leg(lx, h[1]);
  if (sA !== sB) { const Y = V.cross ? V.cross : !V.flat ? LANE.mid : AF.at === 'R' ? LANE.front : LANE.rear;
    yield* leg(lx, Y); yield* leg(tx, Y); }
  yield* leg(tx, y); yield* leg(x, y, face);
}
const hangQ = () => yawQ(CRAB.yaw);
function* shell(side, open) { const s = CRAB.sh[side]; if (!s) return; s.tT = open ? 1 : 0; yield until(() => s.t === s.tT); }
function* toBay(k) { const side = BAY[k][0]; yield* shell(side, true); yield* turnTo(hangQ()); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* hand(bayW(k), .5); TL[k].at = 'shell'; DM.tool = null; yield* wait(.1); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* shell(side, false); }
function* fromBay(k) { const side = BAY[k][0]; yield* shell(side, true); yield* turnTo(hangQ()); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* hand(bayW(k), .5); TL[k].at = 'hand'; DM.tool = k; yield* wait(.1); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* shell(side, false); }
function* change(k) { if (DM.tool === k) return; if (DM.tool) yield* toBay(DM.tool); yield* fromBay(k); }
function topOf(obj) { obj.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(obj); return { c: bb.getCenter(new T.Vector3()), top: bb.max.y }; }
function* grasp(obj, noLift, at) { const t = topOf(obj), e = new T.Euler().setFromQuaternion(obj.quaternion, 'YXZ'), hq = yawQ(e.y), above = new T.Vector3(at ? at.x : t.c.x, (at && at.onPlank ? at.y + .03 : t.top) + TLEN.grip, at ? at.z : t.c.z);
  yield* turnTo(hq); yield* hand(above.clone().add(new T.Vector3(0, at ? .2 : .45, 0))); yield* hand(above, .5);
  DM.held = { root: obj }; const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(obj.position, obj.quaternion, new T.Vector3(1, 1, 1)); DM.heldOff = hm.invert().multiply(om); yield* wait(.15);
  if (!noLift) yield* hand(new T.Vector3(DM.hand.x, Math.max(DM.hand.y + .3, CR.fitted ? CRAB.y + 1.6 : -1e9), DM.hand.z)); }
function* setAt(p, q, hover) { const D = DM, off = D.heldOff, op = new T.Vector3(), oq = new T.Quaternion(); off.decompose(op, oq, new T.Vector3()); const hq = q.clone().multiply(oq.clone().invert()), wp = p.clone().sub(op.clone().applyQuaternion(hq));
  const lift = Math.max(wp.y + (hover || .45), D.hand.y); yield* hand(new T.Vector3(D.hand.x, lift, D.hand.z)); D.dirQT.copy(hq); yield* hand(new T.Vector3(wp.x, lift, wp.z)); yield* turnTo(hq); yield* hand(wp, .4); }
function* setAtFree(p, q, v) { const D = DM, op = new T.Vector3(), oq = new T.Quaternion(); D.heldOff.decompose(op, oq, new T.Vector3()); const hq = q.clone().multiply(oq.clone().invert()), wp = p.clone().sub(op.clone().applyQuaternion(hq));
  if (!v) { yield* hand(new T.Vector3(wp.x, Math.max(wp.y, D.hand.y) + .1, wp.z)); D.dirQT.copy(hq); yield* turnTo(hq); yield* hand(wp, .5); } else { D.dirQT.copy(hq); yield* hand(wp, v); } }
function* letGo() { yield* wait(.15); const o = DM.held; DM.held = null; DM.heldOff = null; yield* hand(DM.hand.clone().add(new T.Vector3(0, .35, 0)), .8); yield* turnTo(hangQ()); return o; }
/* a small part leaves its tray: drawn from that moment, lying in the tray */
/* small parts (shoes, nuts, screws) are fetched from their tray on foot: the arm never reaches more than 2.0 m (CAIRN ruling 3) */
function* toTray(P) { const t = LAY['tray' + P.tray], m = mountW(), tw = P2W([t[0], t[1], 0]); if (hyp(m.x - tw.x, m.z - tw.z) < (CR.fitted ? 2.0 : 1.6)) return null;
  const h = siteXY(), back = [h[0], h[1], CRAB.tyaw - V.syaw]; yield* goTo(t[0] + (t[0] > 1 ? 1.1 : -1.1), t[1], t[0] > 1 ? FACE.nx : FACE.px); V.trayTrips = (V.trayTrips || 0) + 1; return back; }
function* trayBack(b) { if (b) yield* goTo(b[0], b[1], b[2]); }
function fromTray(P) { const tp = trayOf(P).position.clone().add(new T.Vector3(0, .03 + P.T / 2, 0)); P.root.position.copy(tp); P.root.quaternion.copy(siteQ()); P.root.visible = true; P.state = 'out'; prevPos.delete(P.root); }
function* place(id, pose, hover) { const P = PCS[id]; yield* change('grip'); let back = null; if (P.state === 'tray') { back = yield* toTray(P); fromTray(P); } yield* grasp(P.root); P.state = 'grip'; yield* trayBack(back); yield* setAt(pose.p, pose.q, hover || .35); yield* letGo(); P.root.position.copy(pose.p); P.root.quaternion.copy(pose.q); P.state = 'placed'; }
/* a screw (or nut): the driver takes it from its tray, turns it along its drive direction and drives it in from outside */
function* driveIn(id, pose, dW) {
  const P = PCS[id]; yield* change('driver'); const back = yield* toTray(P); const tp = trayOf(P).position.clone().add(new T.Vector3(0, .05, 0));
  yield* turnTo(hangQ()); yield* hand(tp.clone().add(new T.Vector3(0, TLEN.driver + .3, 0))); yield* hand(tp.clone().add(new T.Vector3(0, TLEN.driver + P.L / 2, 0)), .4);
  P.root.visible = true; P.state = 'driver'; prevPos.delete(P.root); const sq = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0));
  { const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(new T.Vector3(DM.hand.x, DM.hand.y - TLEN.driver - P.L / 2, DM.hand.z), DM.dirQ.clone().multiply(sq), new T.Vector3(1, 1, 1)); DM.held = { root: P.root }; DM.heldOff = hm.invert().multiply(om); }
  yield* hand(new T.Vector3(DM.hand.x, Math.max(DM.hand.y + .35, CRAB.y + 1.6), DM.hand.z)); yield* trayBack(back);
  const out = pose.p.clone().sub(dW.clone().multiplyScalar(P.L + .03));
  yield* setAtFree(out, pose.q); yield* setAtFree(pose.p, pose.q, .05);
  DM.held = null; DM.heldOff = null; P.root.position.copy(pose.p); P.root.quaternion.copy(pose.q); P.state = 'placed';
  yield* hand(DM.hand.clone().sub(dW.clone().multiplyScalar(.12)), .4); yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); yield* turnTo(hangQ());
}

/* ------------------------------------------------ the work ------------------------------------------------ */
const done = new Set(), done1 = new Set(); const installed = () => [...done];
function* doStep(st, body, view) { V.stepNo = st.n; V.say = 'Step ' + st.n + ' of ' + NSTEP + ': ' + st.say; V.view = view; aim(view, true); V.log.push(st.n); yield* body();
  for (const id of st.installs) { if (PCS[id].state !== 'placed') { V.refusal = { step: st.n, id, state: PCS[id].state }; throw new Error(id + ' is not in place (' + PCS[id].state + ')'); } PCS[id].state = 'installed'; done.add(id); } V.doneSteps = st.n; }
const note = s => { V.say = 'Step ' + V.stepNo + ' of ' + NSTEP + ': ' + s; };
function* gotoCorner(k) { const s = STAND[k]; yield* goTo(s[0], s[1], s[2] > 0 ? FACE.px : FACE.nx); }
function* probe(k, top) { yield* change('probe'); const C = CORN[k], p = P2W([C.x, C.y, top + TLEN.probe]); yield* turnTo(hangQ()); yield* hand(p.clone().add(new T.Vector3(0, .3, 0))); yield* hand(p, .4); yield* wait(.2); const r = { k, top: +(DM.hand.y - TLEN.probe - V.sbase).toFixed(4) }; V.readings.push(r); yield* hand(p.clone().add(new T.Vector3(0, .3, 0))); return r; }
const HEAPV = { FL: 0, FR: 0, RL: 0, RR: 0 };
function heapSet(k, vol) { const h = FIX.heap[k]; h.visible = vol > 1e-5; const s = Math.cbrt(Math.max(vol, 1e-6) / .036); h.scale.set(s * 1.3, Math.max(.001, s * .55), s * 1.3); }
function* dig(k) {
  const C = CORN[k], N = 6, per = V.vol.pocket / N, pk = FIX.pocket[k], hp = HEAPS[k]; yield* change('scoop'); yield* turnTo(hangQ()); pk.visible = true;
  for (let i = 0; i < N; i++) { const p = P2W([C.x + (i % 2 ? .1 : -.1), C.y + (i % 3 - 1) * .1, .02]);
    yield* hand(p.clone().add(new T.Vector3(0, TLEN.scoop + .4, 0))); yield* hand(p.clone().add(new T.Vector3(0, TLEN.scoop - .04, 0)), .5);
    V.dirt.dug += per; pk.scale.set(1, 1 + i, 1);
    yield* hand(p.clone().add(new T.Vector3(0, TLEN.scoop + .45, 0))); yield* hand(P2W([hp[0], hp[1], .45 + TLEN.scoop])); HEAPV[k] += per; heapSet(k, HEAPV[k]); yield* wait(.15); }
}
function* gravel(k) { const C = CORN[k]; yield* change('scoop'); yield* goTo(LAY.gravelStand[0], LAY.gravelStand[1], FACE.ny); yield* turnTo(hangQ()); const tb = FIX.tub.position.clone();
  yield* hand(tb.clone().add(new T.Vector3(0, TLEN.scoop + .6, 0))); yield* hand(tb.clone().add(new T.Vector3(0, TLEN.scoop + .25, 0)), .5); yield* hand(tb.clone().add(new T.Vector3(0, TLEN.scoop + .6, 0)));
  yield* gotoCorner(k); const p = P2W([C.x, C.y, -.17 + TLEN.scoop]); yield* hand(p.clone().add(new T.Vector3(0, .5, 0))); yield* hand(p, .5); FIX.bed[k].visible = true; V.dirt.gravel += V.vol.gravel; yield* wait(.2); yield* hand(p.clone().add(new T.Vector3(0, .5, 0)));
  yield* change('tamper'); for (let i = 0; i < 4; i++) { const q = P2W([C.x + (i % 2 ? .12 : -.12), C.y + (i < 2 ? .12 : -.12), -.188 + TLEN.tamper]); yield* hand(q.clone().add(new T.Vector3(0, .2, 0)), 1); yield* hand(q, 1); }
  yield* hand(P2W([C.x, C.y, .6]), 1); }
/* ---- the blocks: the collector brings each on its bed, the crab hooks the plank skid on the bed edge and eases the block down it into the pocket (it never lifts a block) ---- */
const colSpot = k => { const b = BLOCKAT[k], C = CORN[k], right = C.x > 1; return { x: b.col[0], y: C.y + (right ? -1 : 1) * BLOCKZ[k], face: right ? FACE.py : FACE.ny }; };
/* the collector's round: outside the crab's lanes, behind (y 6.4) and in front (y -2.9) of everything, never past the winch side between the frames */
const CRING = { R: 4.45, L: -2.45, rear: 6.4, front: -2.9 };
const CROUTE = { RR: [[CRING.R, CRING.rear]], FR: [[CRING.R, CRING.rear], [CRING.L, CRING.rear], [CRING.L, CRING.front], [CRING.R, CRING.front]], RL: [[CRING.R, CRING.front], [CRING.L, CRING.front]], FL: [] };   /* the winch already stands on the right between the corners, so the right side is reached from one end only */
function* colToSpot(k) { const sp = colSpot(k); yield* colGo([...CROUTE[k], [sp.x, sp.y]], sp.face); }
/* a plank's turn from its long axis (local x) and the vertical, with no roll: safe even when the axis points back along site -x */
function alongQ(u) { const x = u.clone().normalize(), z = new T.Vector3().crossVectors(x, new T.Vector3(0, 1, 0)).normalize(), y = new T.Vector3().crossVectors(z, x); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); }
function skidPose(k) { const C = CORN[k], right = C.x > 1, s = right ? -1 : 1, top = colW(new T.Vector3(.45, CB.BY, BLOCKZ[k])), foot = P2W([C.x - s * .275, C.y, -.188]);
  const d = foot.clone().sub(top), L = 2.1, u = d.clone().normalize(), c = top.clone().add(u.clone().multiplyScalar(L / 2 - .02)), q = alongQ(u), n = new T.Vector3(0, 1, 0).applyQuaternion(q);
  return { p: c.add(n.clone().multiplyScalar(.02)), q, top, foot, u, n, slope: Math.asin(Math.min(1, -u.y)) }; }
/* the skid is taken by its end nearer the crab (0.75 m from its middle), so the arm stays inside 2.0 m */
function skidNear() { FIX.skid.updateMatrixWorld(true); const r = FIX.skid.localToWorld(new T.Vector3(.9, 0, 0)); r.onPlank = true; return r; }   /* its inner end (the foot when laid; toward the site on the bed), 0.15 m in */
/* on the bed the skid lies over the next block, pointing the way it will be laid (toward that block's pocket), its inner end over the crab's side */
function skidBedPose(k, rowK, low, back) {   /* worked out where the collector will stand for block k, then carried in the bed's own frame */
  const sp = colSpot(k), st = S(sp.x, sp.y, sp.face), c = Math.cos(st[2]), sn = Math.sin(st[2]), W = lp => new T.Vector3(st[0] + lp.x * c + lp.z * sn, COL.y + lp.y, st[1] - lp.x * sn + lp.z * c);
  const C = CORN[k], cw = P2W([C.x, C.y, 0]), tA = W(new T.Vector3(.45, CB.BY + (low ? 0 : .24) + .04, BLOCKZ[rowK || k])), tB = W(new T.Vector3(-.45, CB.BY + (low ? 0 : .24) + .04, BLOCKZ[rowK || k])), top = tA.distanceTo(cw) < tB.distanceTo(cw) ? tA : tB, u = cw.clone().sub(top); u.y = 0; u.normalize(); const pw = top.clone().sub(u.clone().multiplyScalar(back || .3)), qw = alongQ(u);
  const dx = pw.x - st[0], dz = pw.z - st[1], lp = new T.Vector3(dx * c - dz * sn, pw.y - COL.y, dx * sn + dz * c), lq = yawQ(st[2]).invert().multiply(qw);
  return { p: colW(lp), q: colQ().multiply(lq) }; }
/* a plank moved by one end: the grip holds that end and the plank turns about it to its new lie (the far end slides on the bed edge); the arm follows the gripped end */
function* plankTo(obj, p1, q1, gripW) { const gl = obj.worldToLocal(DM.hand.clone().sub(new T.Vector3(0, .04 + TLEN.grip, 0))), p0 = obj.position.clone(), q0 = obj.quaternion.clone(), held = DM.held; DM.held = null;
  const g1 = gl.clone().applyQuaternion(q1).add(p1), d = gripW.distanceTo(g1); let t = 0;
  DM.follow = () => obj.localToWorld(gl.clone()).add(new T.Vector3(0, .04 + TLEN.grip, 0));
  yield until(dt => { t = Math.min(1, t + .4 * dt / Math.max(d, .3)); obj.position.copy(p0).lerp(p1, t); obj.quaternion.copy(q0).slerp(q1, t); obj.updateMatrixWorld(true); return t >= 1; });
  obj.position.copy(p1); obj.quaternion.copy(q1); DM.follow = null; DM.held = held;
  if (held) { const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(obj.position, obj.quaternion, new T.Vector3(1, 1, 1)); DM.heldOff = hm.invert().multiply(om); } }   /* still held where it now lies */
function* setSkid(k) { V.phase = 'setSkid'; yield* change('grip'); const sn0 = skidNear(), noLift = true; if (!V.skidDbg) V.skidDbg = { k, bb: boxCornersBp(new T.Box3().setFromObject(FIX.skid), new T.Matrix4()).map(p => p.map(q => +q.toFixed(2))), near: (() => { const l = W3.site.worldToLocal(sn0.clone()); return [l.x, -l.z]; })(), want: (() => { const l = W3.site.worldToLocal(skidBedPose(k).p.clone()); return [l.x, -l.z]; })() }; yield* grasp(FIX.skid, noLift, sn0); COL.cargo.delete(FIX.skid); FIX.skidAt = 'crab'; const sp = skidPose(k); yield* plankTo(FIX.skid, sp.p, sp.q, sn0);   /* its inner end slid off the bed edge and lowered into the pocket, the outer end staying on the bed */
  yield* letGo(); FIX.skid.position.copy(sp.p); FIX.skid.quaternion.copy(sp.q); FIX.skidAt = 'ramp ' + k; }
const SKORDER = ['RR', 'FR', 'RL', 'FL'];   /* in this order the skid always goes back onto the next block's row on the crab's side of the bed */
function lastSkidPose(k, gripW) { const gl = FIX.skid.worldToLocal(gripW.clone()), m = mountW(); let best = null, bd = 1e9;
  for (const lat of [.3, -.3]) for (const a of [PI / 2, -PI / 2]) { const pc = colW(new T.Vector3(lat, CB.BY + .04, 0)), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a).multiply(skidBedPose(k).q), e = gl.clone().applyQuaternion(q).add(pc), d = e.distanceTo(m); if (d < bd) { bd = d; best = { p: pc, q }; } } return best; }
function* skidBack(k) { V.phase = 'skidBack'; yield* change('grip'); if (k === 'FR' || k === 'FL') { const st = BLOCKAT[k].stand; yield* walkTo(st[0], st[1] + (k === 'FL' ? .4 : .22), FACE[st[2]], true); }   /* a step back: the skid goes onto the bed beside it */  const sk0 = skidNear(); yield* grasp(FIX.skid, true, sk0); FIX.skidAt = 'crab'; const nx = SKORDER[SKORDER.indexOf(k) + 1], bp = nx ? skidBedPose(nx, null, false, nx === 'RL' ? 1.0 : nx === 'FR' ? .15 : .3) : lastSkidPose(k, sk0),   /* (the RL row passes beside the crab at FR: that time it lies further over the bed) */ p = bp.p, q = bp.q;   /* the last time: along the bed on the crab's side, nothing hanging over */   /* the last time: laid along the bed, its gripped end toward the crab */ if (!nx) { const out = new T.Vector3().subVectors(colW(new T.Vector3(0, 0, 0)), sk0).setY(0).normalize(), up = new T.Vector3(0, .7, 0), s0 = sk0.clone();   /* the last time: up out of the pocket, out over the bed edge, then turned to lie along the bed */
    yield* plankTo(FIX.skid, FIX.skid.position.clone().add(up), FIX.skid.quaternion.clone(), s0); s0.add(up);
    yield* plankTo(FIX.skid, FIX.skid.position.clone().add(out.clone().multiplyScalar(1.4)), FIX.skid.quaternion.clone(), s0); s0.add(out.clone().multiplyScalar(1.4)); yield* plankTo(FIX.skid, p, q, s0); }
  else yield* plankTo(FIX.skid, p, q, sk0);   /* slid back up onto the bed the way it came off */
  yield* wait(.15); DM.held = null; DM.heldOff = null; yield* hand(DM.hand.clone().lerp(mountW(), .3).add(new T.Vector3(0, .1, 0)), .8); toCargo(FIX.skid, p, q);   /* the grip comes off back toward the crab */ FIX.skidAt = 'collector'; }
function* slideBlock(k) { V.phase = 'slide';
  const B = PCS['base' + k], C = CORN[k], sp = skidPose(k), m = B.mass || 76.8, hb = m * (Math.sin(sp.slope) - MU * Math.cos(sp.slope)); V.holdBack.push({ k, slopeDeg: +(sp.slope * 180 / PI).toFixed(1), kgf: +Math.max(0, hb).toFixed(1) });
  yield* change('grip'); yield* turnTo(hangQ()); const t0 = topOf(B.root); yield* hand(new T.Vector3(t0.c.x, t0.top + TLEN.grip + .3, t0.c.z)); yield* hand(new T.Vector3(t0.c.x, t0.top + TLEN.grip, t0.c.z), .4);
  COL.cargo.delete(B.root); B.state = 'sliding'; const p0 = B.root.position.clone(), q0 = B.root.quaternion.clone(), hOff = new T.Vector3(0, .1 + TLEN.grip, 0);
  DM.follow = () => B.root.position.clone().add(hOff.clone().applyQuaternion(B.root.quaternion).multiplyScalar(1)).add(new T.Vector3(0, 0, 0));
  note('The crab pushes the ' + k + ' block to the bed edge and holds it back with the grip as it slides down the skid (' + Math.max(0, hb).toFixed(0) + ' kg of hold-back on a ' + (sp.slope * 180 / PI).toFixed(0) + ' deg skid); it is never lifted.');
  /* 1 along the bed to its edge (level), 2 tip onto the skid, 3 down the skid, 4 off its foot onto the gravel and into place */
  const edge = sp.top.clone().add(new T.Vector3(0, .1 + .01, 0)).sub(sp.u.clone().setY(0).normalize().multiplyScalar(.21)), qs = new T.Quaternion().setFromUnitVectors(sp.u.clone().setY(0).normalize(), sp.u).multiply(q0);
  const onSkid = s => sp.top.clone().add(sp.u.clone().multiplyScalar(s)).add(sp.n.clone().multiplyScalar(.1 + .02 + .01));
  const L = sp.top.distanceTo(sp.foot), f = poseOf(B.id), segs = [[p0, q0, edge, q0, .25], [edge, q0, onSkid(.25), qs, .25], [onSkid(.25), qs, onSkid(L - .2), qs, .35], [onSkid(L - .2), qs, f.p, f.q, .2]];
  for (const [a, qa, b, qb, v] of segs) { const d = a.distanceTo(b); let t = 0; yield until(dt => { t = Math.min(1, t + v * dt / Math.max(d, .05)); B.root.position.copy(a).lerp(b, t); B.root.quaternion.copy(qa).slerp(qb, t); return t >= 1; }); }
  B.root.position.copy(f.p); B.root.quaternion.copy(f.q); DM.follow = null; yield* hand(DM.hand.clone().lerp(mountW(), .35).add(new T.Vector3(0, .1, 0)));   /* the grip comes off back toward the crab */
  B.state = 'placed'; for (const id of ['bolt' + k, 'plate' + k]) { const o = PCS[id]; W3.grp.attach(o.root); const pf = poseOf(id); o.root.position.copy(pf.p); o.root.quaternion.copy(pf.q); o.state = 'placed'; } V.blocksLeft--; V.blocksDelivered++;
}
function* setBlock(k) {
  const b = BLOCKAT[k], C = CORN[k], st = b.stand;
  yield* walkTo(1, 1.45, FACE.py);   /* wait in the empty middle while the collector comes (straight across the footprint) */
  note('The collector brings the ' + k + ' block on its bed.'); yield* colToSpot(k);
  yield* walkTo(st[0], st[1], FACE[st[2]]);
  yield* setSkid(k); yield* slideBlock(k); yield* skidBack(k);
  /* levelled: the probe reads the top; sand from the heap goes back round the block in three scoops */
  yield* walkTo(PROBEX[STAND[k][2] > 0 ? 'L' : 'R'], STAND[k][1], STAND[k][2] > 0 ? FACE.px : FACE.nx);   /* straight across inside the footprint, clear of the collector */
  const r = yield* probe(k, .02); r.want = .02; r.ok = Math.abs(r.top - .02) < .003;
  yield* change('scoop'); yield* turnTo(hangQ()); const hp = HEAPS[k], N = 3; for (let i = 0; i < N; i++) { yield* hand(P2W([hp[0], hp[1], .5 + TLEN.scoop])); yield* hand(P2W([hp[0], hp[1], .2 + TLEN.scoop]), .6); HEAPV[k] -= V.vol.back / N; heapSet(k, HEAPV[k]); yield* hand(P2W([C.x + .24 * (i - 1), C.y + (C.y > 1 ? .26 : -.26), .3 + TLEN.scoop])); V.dirt.back += V.vol.back / N; yield* wait(.15); }
  FIX.pocket[k].visible = false; FIX.bed[k].visible = false;
  const ring = part('store3_packed_' + k, a => { for (const s of [-1, 1]) { a.box(.55, .006, .075, 0, .003, s * .2375, 'dirt2'); a.box(.075, .006, .4, s * .2375, .003, 0, 'dirt2'); } }); ring.position.copy(P2W([C.x, C.y, 0])); ring.quaternion.copy(siteQ()); W3.grp.add(ring);
}
/* ---- ground screws: the driver takes one off the rack (or the collector's bed), carries it to its place and turns it down 0.9 m, the eye 0.1 m proud; pulling is the same backwards ---- */
const gsTop = (x, y) => P2W([x, y, 1.0]);
function* fetchScrew(key, stand) { const g = FIX.gs[key]; yield* change('driver');
  if (g.state === 'rack') yield* goTo(LAY.rackStand[0], LAY.rackStand[1], FACE.ny); else if (stand) yield* goTo(stand[0], stand[1], stand[2]);
  yield* turnTo(hangQ()); const t = topOf(g.g); yield* hand(new T.Vector3(t.c.x, t.top + TLEN.driver + .3, t.c.z)); yield* hand(new T.Vector3(t.c.x, t.top + TLEN.driver, t.c.z), .4);
  COL.cargo.delete(g.g); DM.held = { root: g.g }; const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(g.g.position, g.g.quaternion, new T.Vector3(1, 1, 1)); DM.heldOff = hm.invert().multiply(om); g.state = 'carried'; yield* wait(.15);
  yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); }
function* groundScrew(key, x, y, stand) { const g = FIX.gs[key]; yield* fetchScrew(key, null); yield* goTo(stand[0], stand[1], stand[2]);
  /* stand the screw up over its spot, then drive it */
  const top = gsTop(x, y), hp = top.clone().add(new T.Vector3(0, .15 + TLEN.driver, 0)), q = siteQ(); yield* setAtFree(new T.Vector3(top.x, top.y + .05, top.z), q); DM.held = null; DM.heldOff = null; g.g.position.copy(top); g.g.quaternion.copy(q); g.x = x; g.y = y; g.state = 'driving';
  yield* hand(hp, .5); let d = 0; const s0 = top.clone();
  yield until(dt => { d = Math.min(1, d + .35 * dt); g.g.position.copy(s0).add(new T.Vector3(0, -d * .9, 0)); g.g.rotation.y = V.syaw + d * 40; DM.handT.copy(g.g.position.clone().add(new T.Vector3(0, .15 + TLEN.driver, 0))); DM.hand.copy(DM.handT); return d >= 1; });
  g.g.position.copy(P2W([x, y, .1])); g.g.quaternion.copy(siteQ()); g.state = 'in'; V.screwsDriven++; yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); }
function* pullScrew(key, stand) { const g = FIX.gs[key]; if (stand[3] === 'direct') yield* walkTo(stand[0], stand[1], stand[2]); else yield* goTo(stand[0], stand[1], stand[2]); yield* change('driver'); yield* turnTo(hangQ());
  const s0 = P2W([g.x, g.y, .1]); yield* hand(s0.clone().add(new T.Vector3(0, .15 + TLEN.driver + .3, 0))); yield* hand(s0.clone().add(new T.Vector3(0, .15 + TLEN.driver, 0)), .4); g.state = 'pulling'; let d = 0;
  yield until(dt => { d = Math.min(1, d + .35 * dt); g.g.position.copy(s0).add(new T.Vector3(0, d * .9, 0)); g.g.rotation.y = V.syaw - d * 40; DM.handT.copy(g.g.position.clone().add(new T.Vector3(0, .15 + TLEN.driver, 0))); DM.hand.copy(DM.handT); return d >= 1; });
  g.g.quaternion.copy(siteQ()); DM.held = { root: g.g }; const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(g.g.position, g.g.quaternion, new T.Vector3(1, 1, 1)); DM.heldOff = hm.invert().multiply(om); g.state = 'carried'; V.screwsPulled++;
  yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); }
/* put whatever the crab holds onto the collector's bed at a bed-local place (lying), from where it stands */
function* onBed(lp, lq) { const p = colW(lp), q = colQ().multiply(lq); yield* setAt(p, q, .3); const o = DM.held.root; DM.held = null; DM.heldOff = null; yield* hand(DM.hand.clone().add(new T.Vector3(0, .35, 0)), .8); toCargo(o, p, q); yield* turnTo(hangQ()); }
/* ---- the A-frame: the crab lifts it by its left leg; its feet turn on the anchor heads ---- */
function* tiltAF(toAng, why) { const S = STN[AF.at]; yield* goTo(S.raise[0], S.raise[1], S.raise[2] !== undefined ? S.raise[2] : FACE.px); yield* change('grip');
  const g0 = legGripW(); yield* turnTo(hangQ()); yield* hand(g0.clone().add(new T.Vector3(0, .35 + TLEN.grip, 0))); yield* hand(g0.clone().add(new T.Vector3(0, TLEN.grip, 0)), .5);
  AF.state = 'moving'; note(why); DM.follow = () => legGripW().add(new T.Vector3(0, TLEN.grip, 0));
  yield until(dt => { AF.ang = toward(AF.ang, toAng, 12 * dt); return AF.ang === toAng; });
  AF.state = toAng === S.erect ? 'erect' : 'lying'; yield* wait(.4); DM.follow = null; yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); }
function* hookBackGuy(on) { const S = STN[AF.at], bA = P2W([S.back[0], S.back[1], .1]); yield* goTo(S.back[0], S.back[1] + (AF.at === 'R' ? -.45 : .75), AF.at === 'R' ? FACE.py : FACE.ny); yield* change('grip'); yield* turnTo(hangQ());
  yield* hand(bA.clone().add(new T.Vector3(0, .4 + TLEN.grip, 0))); yield* hand(bA.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4); AF.backOn = on; V.backGuy = on; yield* wait(.3); yield* hand(bA.clone().add(new T.Vector3(0, .5, 0))); }
/* ---- the winch (fixed): dock = the crab reverses its rear PTO into the drive dock; brake on whenever the drive stops ---- */
function* dock() { const W = AF.W, dx = WINCH[0] - (.42 + .04) - CRAB.rd;
  yield* goTo((V.dockApp || DOCKAPP)[0], (V.dockApp || DOCKAPP)[1], FACE.nx); note('The crab reverses in straight; its rear PTO shaft meets the dock shaft between the angled guides.'); yield* walkTo(dx, WINCH[1], FACE.nx, true);
  yield until(dt => { W.sleeve = Math.min(1, W.sleeve + 1.2 * dt); return W.sleeve >= 1; }); W.docked = true; V.docked = AF.at; V.dockCount = (V.dockCount || 0) + 1; V.dockAims = V.dockAims || []; V.dockAims.push(dockAim()); }
/* the crab's backward vector (its model faces +z: claws in front, so backward is -z) against the line from the crab to the winch's drive dock, in degrees */
function dockAim() { CRAB.grp.updateMatrixWorld(true); const cen = nm => { const o = CRAB.model.getObjectByName(nm); const b = new T.Box3().setFromObject(o); return b.getCenter(new T.Vector3()); };
  /* measured from the model, not assumed: forward = from the hopper (rear) to the middle of the two claws (front); the backward vector is its opposite */
  const fw = cen('claw_l').add(cen('claw_r')).multiplyScalar(.5).sub(cen('hopper')).setY(0).normalize(), back = fw.negate(), dk = AF.sleeve.getWorldPosition(new T.Vector3()), to = dk.sub(CRAB.grp.getWorldPosition(new T.Vector3())).setY(0).normalize(); return +(Math.acos(clamp(back.dot(to), -1, 1)) * 180 / PI).toFixed(2); }
function* undock() { const W = AF.W; if (W.drive) throw new Error('undock with the drive running'); W.brake = true; yield until(dt => { W.sleeve = Math.max(0, W.sleeve - 1.2 * dt); return W.sleeve <= 0; }); W.docked = false; V.docked = null; yield* walkTo((V.dockApp || DOCKAPP)[0], (V.dockApp || DOCKAPP)[1], FACE.nx); }
function* runDrive(f) { const W = AF.W; if (!W.docked) throw new Error('drive without the PTO docked'); W.brake = false; W.drive = true; yield until(f); W.drive = false; W.brake = true; yield* wait(.2); }
function sling(Fr) { return P2W(slingBp(Fr, Fr.ang)); }
function slingBp(Fr, a) { const h = PCS[Fr.header], c = [h.c[0], h.c[1] + (Fr.id === 'R' ? 1 : -1) * (h.W / 2 + .005), h.c[2] + h.T / 2]; const r = rotX([0, c[1] - Fr.P[0], c[2] - Fr.P[1]], a); return [c[0], r[1] + Fr.P[0], r[2] + Fr.P[1]]; }
/* ---- the frames: posts DRAGGED sideways along the dunnage (never lifted), header and small parts with the grip ---- */
function* dragPost(id) { const P = PCS[id], f = poseOf(id, FRAMES[P.frame].flat), y = f.p.clone(); const cy = (() => { const l = W3.site.worldToLocal(f.p.clone()); return -l.z; })();
  yield* goTo(LANE.L, cy, FACE.px); yield* change('grip'); yield* grasp(P.root, true); P.state = 'drag';
  note('The crab drags the ' + id.replace('post', '') + ' post sideways along the dunnage (' + P.mass.toFixed(0) + ' kg: it slides, it is not lifted).');
  const tx = siteXY()[0] + (P.c[0] - LAY.posts[id]); const hl = (() => { const v = DM.hand.clone(), s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw), dx = v.x - CRAB.x, dz = v.z - CRAB.z; return [dx * c - dz * s, v.y - CRAB.y, dx * s + dz * c]; })();
  DM.follow = () => crabL2W(hl[0], hl[1], hl[2]); yield* walkTo(tx, cy, FACE.px, false, true); DM.follow = null;
  yield* letGo(); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.state = 'placed'; V.drags.push({ id, kg: P.mass, m: +(P.c[0] - LAY.posts[id]).toFixed(2) }); }
/* the front header is reached between the standing rear posts, from behind: in and out straight along x = 1 */
function* goToStand(t) { if (t[1] > 2.5) { yield* goTo(1, LANE.rear, FACE.ny); yield* walkTo(t[0], t[1], t[2]); } else yield* goTo(t[0], t[1], t[2]); }
function* placeHeader(f) { const Fr = FRAMES[f], P = PCS[Fr.header], xy = LAY.headers[Fr.header], st = f === 'R' ? [1, -1.5, FACE.py] : [1, 4.6, FACE.ny];
  yield* goTo(st[0], st[1], st[2]); yield* change('grip'); yield* grasp(P.root); P.state = 'grip';
  const tgt = f === 'R' ? [1, -.95, FACE.py] : [1, 3.1, FACE.ny]; yield* goToStand(tgt); const pose = poseOf(P.id, Fr.flat); yield* setAt(pose.p, pose.q, .3); yield* letGo(); P.root.position.copy(pose.p); P.root.quaternion.copy(pose.q); P.state = 'placed'; if (f === 'F') yield* walkTo(1, LANE.rear, FACE.ny); }
function* assembleFlat(f) {
  const Fr = FRAMES[f], a = Fr.flat, Wk = WORKS[f], WL = () => goTo(Wk.L[0], Wk.L[1], FACE.px), WR = () => goTo(Wk.R[0], Wk.R[1], FACE.nx);
  V.flat = f; for (const id of [Fr.posts[1], Fr.posts[0]]) yield* dragPost(id);
  yield* placeHeader(f);
  for (const side of [-1, 1]) { yield* (side < 0 ? WL() : WR());
    for (const k of Fr.corners.filter(c => CORN[c].side === side)) { const P = PCS['cleat' + k]; yield* place(P.id, poseOf(P.id, a), .3);
      for (const j of [1, 2]) { const id = 'cleat' + k + '_s' + j; yield* driveIn(id, poseOf(id, a), screwDirW(id, a)); } }
    for (const id of Fr.hs.filter(i => Math.sign(PCS[i].c[0] - 1) === side)) yield* driveIn(id, poseOf(id, a), screwDirW(id, a)); }
  for (const id in PCS) if (PCS[id].frame === f) Fr.tg.attach(PCS[id].root);
}
function* raiseFrame(f) {
  const Fr = FRAMES[f], W = AF.W, head = headW();
  for (const k of Fr.corners) { yield* gotoCorner(k); yield* place('shoe' + k, poseOf('shoe' + k), .3); yield* driveIn('nut' + k, poseOf('nut' + k), new T.Vector3(0, -1, 0)); }
  yield* dock(); const target = sling(Fr); AF.hookAt = head.clone().add(new T.Vector3(0, -.3, 0)); const lenT = head.distanceTo(target);
  note('Drive on, brake off: the hook goes down to the ' + Fr.name + ' header. Drive stops: brake on.');
  yield* runDrive(dt => { const d = AF.hookAt.distanceTo(head), nd = Math.min(lenT, d + .5 * dt); AF.hookAt = head.clone().lerp(target, nd / lenT); W.wound -= .5 * dt; return nd >= lenT; });
  yield* undock(); const ss = f === 'R' ? [1, -.95, FACE.py] : [1, 3.1, FACE.ny]; yield* goToStand(ss); yield* change('grip');
  const sp = sling(Fr); yield* turnTo(hangQ()); yield* hand(sp.clone().add(new T.Vector3(0, .5 + TLEN.grip, 0))); yield* hand(sp.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4); Fr.sling = 'on'; note('Sling round the middle of the ' + Fr.name + ' header, on the hook.'); yield* wait(.3); yield* hand(sp.clone().add(new T.Vector3(0, .6, 0))); if (f === 'F') yield* walkTo(1, LANE.rear, FACE.ny);
  yield* dock();
  note('Take the slack. Trial lift: 50 mm, then pause and check the anchors.');
  const z0 = slingBp(Fr, Fr.flat)[2], sgn = -Math.sign(Fr.flat), rate = 4.5; let trialA = Fr.flat; while (slingBp(Fr, trialA)[2] - z0 < .05) trialA += sgn * .01;
  const names = ['W', 'A1', 'A2', 'A3'], anch0 = names.map(n => FIX.gs[n].g.position.clone());
  Fr.lifting = true; yield* runDrive(dt => { Fr.ang = sgn > 0 ? Math.min(trialA, Fr.ang + rate * dt) : Math.max(trialA, Fr.ang - rate * dt); W.wound += rate * dt * .05; return Fr.ang === trialA; });
  yield* wait(1.5); const moved = Math.max(...names.map((n, i) => FIX.gs[n].g.position.distanceTo(anch0[i]))), mm = (slingBp(Fr, Fr.ang)[2] - z0) * 1000;
  V.trials.push({ frame: f, mm: +mm.toFixed(1), paused: 1.5, anchorsMoved: moved, at: V.t }); Fr.trialDone = true; note('Trial lift ' + Math.round(mm) + ' mm held 1.5 s. The anchors did not move. Lifting on, slowly.');
  if (moved > .002) throw new Error('an anchor moved');
  yield* runDrive(dt => { Fr.ang = sgn > 0 ? Math.min(0, Fr.ang + rate * dt) : Math.max(0, Fr.ang - rate * dt); W.wound += rate * dt * .05; return Fr.ang === 0; }); Fr.lifting = false;
  note('The ' + Fr.name + ' frame stands plumb on its pivot shoes. Drive stops: brake on. The sling stays on.');
  yield* undock();
  /* two guy lines from the post tops to ground screws (rear frame: forward-left GA and back-right GB; front frame: back-left GC and forward to the A-frame's back anchor) */
  const gy = f === 'R' ? [['RL', 'GA', [LANE.L, -1.0, FACE.px]], ['RR', 'GB', [3.1, 4.5, FACE.nx]]] : [['FL', 'GC', [LANE.L, 3.6, FACE.px]], ['FR', 'A3', [1, -1.25, FACE.ny]]];
  Fr.guys = [];
  for (const [k, an, stand] of gy) { if (FIX.gs[an].state !== 'in') yield* groundScrew(an, GSP[an][0], GSP[an][1], stand); yield* goTo(stand[0], stand[1], stand[2]); yield* change('grip'); yield* turnTo(hangQ()); const a = FIX.gs[an], eye = P2W([a.x, a.y, .1]);
    const C = CORN[k], post = PCS['post' + k], r = rope('guy' + k, 'rope', .008); r.top = () => P2W([C.x, C.y, post.L + DZ - .05]); r.eye = eye;
    yield* hand(eye.clone().add(new T.Vector3(0, .4 + TLEN.grip, 0))); yield* hand(eye.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4); Fr.guys.push(r); V.guys = (V.guys || 0) + 1; yield* wait(.3); yield* hand(eye.clone().add(new T.Vector3(0, .5, 0))); }
  Fr.held = 'guyed';
  for (const k of Fr.corners) { yield* gotoCorner(k); for (const id of Fr.shoeScrews.filter(i => Math.sign(PCS[i].c[0] - 1) === CORN[k].side)) yield* driveIn(id, poseOf(id), screwDirW(id)); }
  Fr.held = 'guyed+screwed'; V.flat = null;
  yield* dock(); note('Eased: the frame stands on its own shoes and guys; the sling goes slack.'); let e = 0; yield* runDrive(dt => { e += dt; W.wound -= .1 * dt; return e > .5; }); Fr.load = 'off';
  yield* undock(); const kR = Fr.corners[1]; yield* gotoCorner(kR); yield* change('grip'); yield* turnTo(hangQ());
  const tag = P2W([CORN[kR].x + .35, CORN[kR].y + (f === 'R' ? -.3 : .3), .05]);
  yield* hand(tag.clone().add(new T.Vector3(0, .3 + TLEN.grip, 0))); yield* hand(tag.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4);
  if (Fr.load !== 'off') throw new Error('sling release under load'); Fr.sling = 'off'; note('The release line pulled: the sling drops off the header onto the hook.'); yield* hand(tag.clone().add(new T.Vector3(0, .5, 0)));
  yield* dock(); yield* runDrive(dt => { const d = AF.hookAt.distanceTo(head), nd = Math.max(.3, d - .6 * dt); AF.hookAt = head.clone().lerp(AF.hookAt, nd / Math.max(d, 1e-6)); W.wound += .6 * dt; return nd <= .3 + 1e-6; });
  AF.hookAt = null; yield* undock();
}
/* ---- the A-frame moved to the front (CAIRN ruling 1): lowered outward, taken apart into its four pieces (each 14 kg or less), anchors pulled, all onto the collector, carried round, anchors in, put together lying in the empty footprint, raised ---- */
const AFBED = { legL: [-.25, 1.08, 0], legR: [-.25, 1.18, 0], bar: [-.25, 1.28, -.3], head: [-.25, 1.32, .45] };
const bedQ = (n, isScrew) => isScrew ? new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PI / 2) : yawQ(PI / 2);
function* moveAF() {
  const W = AF.W, U = [1.0, 5.45, FACE.nx];   /* inside the lying A-frame's triangle, clear of both legs and the bar */
  yield* tiltAF(STN.R.lying, 'The crab takes the A-frame by its left leg and lowers it back onto the ground behind the store (its feet turn on the anchor heads; the back guy goes slack).');
  AF.reeved = false; note('The winch rope is run off the head sheave and wound in; the back guy is unhooked and coiled on the head.'); yield* hookBackGuy(false);
  /* the collector comes round to the left of the lying A-frame */
  const cp = [-1.2, 7.3], cpF = [-1.0, 1.3]; note('The collector comes round behind the store, past the lying A-frame\'s head.');
  yield* colGo([[COLPARK[0], cp[1]], cp], FACE.px);   /* behind the head, to the left */
  /* apart: bar pins out, head pins out; each piece (14 kg or less) onto the bed */
  AF.mode = 'apart'; yield* change('grip');
  /* each piece is taken from a stand outside the lying triangle (never over a leg) and carried to the load stand beside the bed */
  const TAKE = { head: [[1, 6.0, FACE.px], [1, 7.65, FACE.ny]], bar: [[-.9, 4.3, FACE.py], [1, 3.95, FACE.py]], legL: [[-.9, 5.0, FACE.px]], legR: [[-.9, 4.3, FACE.py], [1, 3.95, FACE.py], [2.9, 5.0, FACE.nx]] }, LOAD = [-.9, 6.0, FACE.py];
  for (const n of ['head', 'bar', 'legL', 'legR']) { const pc = AF.pc[n], path = TAKE[n];
    for (const w of path) yield* walkTo(w[0], w[1], w[2]); pc.state = 'loose'; yield* grasp(pc.root, false, topOf(pc.root).c);
    for (const w of path.slice(0, -1).reverse()) yield* walkTo(w[0], w[1], w[2]); yield* walkTo(LOAD[0], LOAD[1] - 1.2, FACE.py); yield* walkTo(LOAD[0], LOAD[1], FACE.py);   /* straight in beside the bed: no turning next to it */
    const b = AFBED[n]; yield* onBed(new T.Vector3(b[0], b[1], b[2]), bedQ(n)); pc.state = 'collector'; V.afMoves.push(n); yield* walkTo(LOAD[0], LOAD[1] - 1.2, FACE.py, true); }
  /* the three anchors pulled and each carried by the crab to its place at the front and driven again */
  const anch = { A1: [LEGX[0], STN.F.feet, [LANE.L, -.4, FACE.px], [.65, 3.65, FACE.nx, 'direct']], A2: [LEGX[1], STN.F.feet, [LANE.R, -.4, FACE.nx], [3.0, STN.R.feet, FACE.nx]], A3: [STN.F.back[0], STN.F.back[1], [1, -1.25, FACE.ny], [1, 4.85, FACE.py]] };
  for (const k of ['A1', 'A2', 'A3']) { const a = anch[k]; note('Anchor pulled; the crab carries it round to the front and screws it in again.'); yield* pullScrew(k, a[3]); if (k === 'A1') { yield* walkTo(1.0, 3.6, FACE.ny); yield* walkTo(1.0, 1.45, FACE.ny); } yield* groundScrewHeld(k, a[0], a[1], a[2]); }   /* A1 goes out between the rear posts, clear of the loaded collector */
  /* carried round: the collector backs down the left side to beside the empty footprint */
  AF.at = 'F'; AF.ang = STN.F.lying; note('The collector carries the A-frame down the left side to beside the footprint.');
  yield* goTo(.55, 1.3, FACE.nx); yield* colGo([cpF], FACE.py, true); V.afCarried = true;
  /* the pieces laid out lying inward over the empty footprint, pinned on the anchor heads */
  for (const n of ['legL', 'legR', 'bar', 'head']) { yield* walkTo(.55, 1.3, FACE.nx); yield* change('grip'); const pc = AF.pc[n]; yield* grasp(pc.root, false, topOf(pc.root).c); COL.cargo.delete(pc.root); pc.state = 'loose'; if (n === 'head') yield* walkTo(1, 1.9, FACE.py); else yield* walkTo(1.0, .2, FACE.nx); const f = afPoseOf(n, 'F', STN.F.lying); yield* setAt(f.p, f.q, .3); yield* letGo(); pc.state = 'on'; V.afMoves.push(n + ' set'); }
  AF.mode = 'pivot'; AF.state = 'lying'; AF.reeved = true; note('Pinned: feet on the front anchor heads, bar and head; the winch rope is run back over the head sheave.');
  /* the collector goes back to its place */
  yield* colGo([[cpF[0], 7.3], [COLPARK[0], 7.3], COLPARK], FACE.px);
  yield* tiltAF(STN.F.erect, 'The crab raises the A-frame by its left leg over the front of the store.');
  yield* hookBackGuy(true);
  yield* dock(); note('Rear PTO docked. No-load test: the drive turns the drum, it stops, the brake holds.'); let e = 0; yield* runDrive(dt => { W.wound += .3 * dt; e += dt; return e > 1; }); yield* undock();
}
/* a screw already in the driver: carry to its stand and drive it (as groundScrew, without the fetch) */
function* groundScrewHeld(key, x, y, stand) { const g = FIX.gs[key]; yield* goTo(stand[0], stand[1], stand[2]);
  const top = gsTop(x, y), q = siteQ(); yield* setAtFree(new T.Vector3(top.x, top.y + .05, top.z), q); DM.held = null; DM.heldOff = null; g.g.position.copy(top); g.g.quaternion.copy(q); g.x = x; g.y = y; g.state = 'driving';
  yield* hand(top.clone().add(new T.Vector3(0, .15 + TLEN.driver, 0)), .5); let d = 0; const s0 = top.clone();
  yield until(dt => { d = Math.min(1, d + .35 * dt); g.g.position.copy(s0).add(new T.Vector3(0, -d * .9, 0)); g.g.rotation.y = V.syaw + d * 40; DM.handT.copy(g.g.position.clone().add(new T.Vector3(0, .15 + TLEN.driver, 0))); DM.hand.copy(DM.handT); return d >= 1; });
  g.g.position.copy(P2W([x, y, .1])); g.g.quaternion.copy(siteQ()); g.state = 'in'; V.screwsDriven++; yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); }
/* ================================================ PART 2 OF THE STORE (this page, &store=3): from the end state of part 1 ================================================ */
/* the crane arm (atlas/crane_arm/CAIRN_GRADE.md): telescopic, 1.0 m fixed + 0.6-1.6 m sliding (2.6 m), 4 fold-out outriggers 1.5 m span, quarter-turn wrist coupler; load chart 20/16/12/10 kg at 1.0/1.5/2.0/2.6 m */
const CR = { fitted: false, out: 0, outT: 0, legs: [], outer: null, inner: null, turret: null, coupler: null };
const CRANEMAX = 2.6, PARK = 2.0, HIGH = 2.05, CHART = [[1.0, 20], [1.5, 16], [2.0, 12], [2.6, 10]];
const allowKg = r => { for (const c of CHART) if (r <= c[0] + 1e-6) return c[1]; return 0; };
const armMax = () => CR.fitted ? CRANEMAX : ARMMAX;
/* outrigger pivots on the chassis and their feet when down (crab's own axes, metres; span 1.5 m side to side) */
const OPIV = [[.36, .42, .3], [-.36, .42, .3], [.36, .42, -.3], [-.36, .42, -.3]], OFOOT = [[.75, -.0, .5], [-.75, -.0, .5], [.75, -.0, -.5], [-.75, -.0, -.5]];
function buildCrane() {
  /* on the crab (hidden until fitted): a turret on the top mount, the outer section, the sliding inner section, the coupler, four outriggers */
  CR.turret = part('store3_crane_turret', a => { a.cyl(.07, .08, .22, 12, 0, .11, 0, 'yellow'); a.box(.16, .06, .16, 0, .02, 0, 'iron'); a.cyl(.02, .02, .2, 8, 0, .2, 0, 'steel', 'x'); });
  CR.turret.position.set(ARM.MOUNT[0], ARM.MOUNT[1] - .22, ARM.MOUNT[2]); CR.turret.visible = false; CRAB.grp.add(CR.turret);
  CR.outer = part('store3_crane_outer', a => { a.box(.09, .09, 1, 0, 0, .5, 'yellow'); a.box(.1, .02, .06, 0, .055, .97, 'steelD'); }); CR.outer.visible = false; W3.grp.add(CR.outer);
  CR.inner = part('store3_crane_inner', a => { a.box(.06, .06, 1, 0, 0, .5, 'orange'); }); CR.inner.visible = false; W3.grp.add(CR.inner);
  CR.coupler = part('store3_crane_coupler', a => { a.cyl(.05, .05, .04, 12, 0, 0, 0, 'steelD'); a.box(.11, .015, .03, 0, .02, 0, 'yellow'); }); CR.coupler.visible = false; W3.grp.add(CR.coupler);
  for (let i = 0; i < 4; i++) { const g = new T.Group(); g.name = 'store3_outrigger' + i; g.position.set(OPIV[i][0], OPIV[i][1], OPIV[i][2]); const f = new T.Vector3(OFOOT[i][0] - OPIV[i][0], OFOOT[i][1] - OPIV[i][1], OFOOT[i][2] - OPIV[i][2]), L = f.length();
    const m = part('store3_outrigger' + i + '_m', a => { a.box(.05, L, .05, 0, L / 2, 0, 'yellow'); a.box(.14, .02, .14, 0, L, 0, 'iron'); }); g.add(m); g.visible = false; CRAB.grp.add(g); CR.legs.push({ g, down: f.normalize(), up: new T.Vector3(Math.sign(OPIV[i][0]) * .12, 1, 0).normalize() }); }
  /* the crane kit on its stand at the site, and where the old arm is laid */
  FIX.craneStand = group('store3_crane_stand', W3.grp); FIX.craneStand.add(part('store3_crane_stand_m', a => { for (const x of [-.6, .6]) { a.box(.08, .5, .08, x, .25, -.2, 'wood'); a.box(.08, .5, .08, x, .25, .2, 'wood'); a.box(.1, .04, .5, x, .5, 0, 'wood'); } }));
  FIX.craneStand.position.copy(P2W([LAY3.crane[0], LAY3.crane[1], 0])); FIX.craneStand.quaternion.copy(siteQ());
  FIX.craneKit = part('store3_crane_kit', a => { a.box(1, .09, .09, 0, .565, 0, 'yellow'); a.box(1.6, .06, .06, .1, .64, 0, 'orange'); a.cyl(.07, .08, .22, 12, -.75, .61, 0, 'yellow', 'x'); for (let i = 0; i < 4; i++) a.box(.6, .05, .05, -.3 + .2 * i, .53, .17, 'yellow'); });
  FIX.craneKit.position.copy(FIX.craneStand.position); FIX.craneKit.quaternion.copy(siteQ()); W3.grp.add(FIX.craneKit);
  FIX.oldArm = part('store3_old_arm', a => { a.cyl(.03, .03, 1.2, 10, 0, .55, -.05, 'yellow', 'x'); a.cyl(.035, .045, .3, 10, .7, .55, -.05, 'iron', 'x'); }); FIX.oldArm.visible = false; FIX.oldArm.position.copy(FIX.craneStand.position); FIX.oldArm.quaternion.copy(siteQ()); W3.grp.add(FIX.oldArm);
}
function poseOutriggers(dt) { if (!CR.legs.length) return; CR.out = toward(CR.out, CR.outT, .7 * dt); const e = CR.out * CR.out * (3 - 2 * CR.out);
  for (const l of CR.legs) { l.g.visible = CR.fitted; const d = l.up.clone().lerp(l.down, e).normalize(); l.g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d); } }
function* outriggers(down) { if (!CR.fitted) return; const t = down ? 1 : 0; if (CR.out === t && CR.outT === t) return; if (CRAB.go) throw new Error('outriggers moved while walking');
  CR.outT = t; yield until(() => CR.out === t); V.outOps = (V.outOps || 0) + 1; }
/* every tick: outriggers up whenever the crab walks; down for every high action (hand above 2.05 m or more than 2.0 m out); within 2.0 m for high work; the load chart */
function craneRules() { if (!CR.fitted || !V.started || !CRAB.ready) return; const m = mountW(), l = W3.site.worldToLocal(DM.hand.clone()), hz = l.y - V.sbase, r = hyp(DM.hand.x - m.x, DM.hand.z - m.z);
  V.outChecks = (V.outChecks || 0) + 1; if (CRAB.walking && CR.out > 0) { V.outWalkBad = (V.outWalkBad || 0) + 1; V.outWalkWhat = V.say.slice(0, 60); }
  const high = !DM.stow && (hz > HIGH || r > PARK + 1e-3); if (high) { V.highTicks = (V.highTicks || 0) + 1; if (CR.out < 1) { V.outHighBad = (V.outHighBad || 0) + 1; V.outHighWhat = 'h ' + hz.toFixed(2) + ' r ' + r.toFixed(2) + ' ' + V.say.slice(0, 60); } }
  if (hz > HIGH && r > PARK + 1e-3) { V.parkBad = (V.parkBad || 0) + 1; if (!V.parkFirst) V.parkFirst = 'last hand ' + V.lastHand + ' follow ' + !!DM.follow + ' h ' + hz.toFixed(2) + ' r ' + r.toFixed(2) + ' stow ' + DM.stow + ' hand ' + [l.x, -l.z].map(v => v.toFixed(2)) + ' crab ' + bpOf(CRAB.grp) + ' ' + V.say.slice(0, 80); V.parkWhat = 'h ' + hz.toFixed(2) + ' r ' + r.toFixed(2) + ' ' + V.say.slice(0, 60); }
  if (hz > (V.hiMax || 0)) V.hiMax = hz; }
function massOf(root) { if (!root) return 0; if (root.userData && root.userData.kg) return root.userData.kg; const id = root.name.replace('store3_', ''); if (PCS[id]) return PCS[id].mass || 0; const a = AF.pc[id.replace('af_', '')]; return a ? a.mass : 0; }

/* ---- the layout of part 2's kit (blueprint x, y): trays, the left and right rows, the rear rows (reached from the right lane), the crane stand ---- */
const LAY3 = { trayL: [-2.4, -.6], trayR: [4.2, -.9], crane: [4.9, -2.9], craneStand: [3.0, -2.9, -PI / 2],
  long: { braceLF: [-2.3, .6, 'y'], braceLR: [-2.3, 1.6, 'y'], shelf: [-2.3, 2.75, 'y'], backer: [-2.75, 3.7, 'y'], braceRF: [3.95, 2.75, 'y'], braceRR: [3.95, 3.75, 'y'],
    railF: [1, 5.5, 'x'], railR: [1, 5.8, 'x'], rearBraceL: [1.9, 6.1, 'x'], rearBraceR: [1.9, 6.4, 'x'] },
  beamLaid: { sideL: -.42, sideR: 2.42 }, colPark: [-3.4, 6.8] };
const BEAMOUT = { sideL: -.27, sideR: .27 };   /* laid outboard of the cleats; the arm swings the hanging beam in this far */
/* a slope frame on the roof: x across, s along the slope from the roof centre, h off the roof's middle plane (blueprint 'roof': centre 1, 1.45, 2.45; 15 deg up to the back) */
const C15 = Math.cos(rad(15)), S15 = Math.sin(rad(15));
const slopeC = (x, s, h) => [x, 1.45 + s * C15 - h * S15, 2.45 + s * S15 + h * C15 + DZ];
const LANES = [0, 1, 2, 3].map(i => .05 + .475 * (i + .5));   /* four panel lanes across, 0.475 m each (CAIRN 8 Dec 09:45) */
const PAN = ['roofP1', 'roofP2', 'roofP3', 'roofP4'];
const PORDER = ['roofP4', 'roofP3', 'roofP2', 'roofP1'];   /* side feed: each panel is set down at lane 1 and drawn sideways, so the lanes fill from the far end: 4, 3, 2, 1 */
function addPart3(B, add, fromBp) {
  for (const id of ['sideShimL', 'sideL', 'sideShimR', 'sideR', 'railF', 'railR', 'packLF', 'braceLF', 'packLR', 'braceLR', 'packRF', 'braceRF', 'packRR', 'braceRR', 'rearPackL', 'rearBraceL', 'rearPackR', 'rearBraceR', 'shim', 'backer', 'bracketF', 'bracketR', 'shelf']) fromBp(id, { p3: true });
  const HINT = n => n <= 27 ? [1, 0, 0] : n <= 30 ? [-1, 0, 0] : n <= 34 ? [0, 0, -1] : n <= 40 ? [1, 0, 0] : n <= 46 ? [-1, 0, 0] : n <= 52 ? [0, -1, 0] : n <= 56 ? [0, 0, -1] : n <= 65 ? [-1, 0, 0] : [0, 0, 1];
  for (let n = 25; n <= 67; n++) { const id = 'F' + n; fromBp(id, { p3: true }); const P = PCS[id], r = P.rpy.map(rad), ax = [Math.cos(r[2]) * Math.cos(r[1]), Math.sin(r[2]) * Math.cos(r[1]), -Math.sin(r[1])], h = HINT(n), sg = ax[0] * h[0] + ax[1] * h[1] + ax[2] * h[2] < 0 ? -1 : 1; P.dir = ax.map(v => v * sg); }
  /* THE ROOF (declared deviation, CAIRN 8 Dec 09:45): the blueprint's one 'roof' module (2.95 x 1.90 x 0.07 m, 176.6 kg) is built as FOUR salvaged panels, 0.475 m across x 2.95 m down the slope, 44.1 kg each, side by side; 4 panels = blueprint 'roof' */
  const R = B.roof; V.roofBp = { c: R.centre_m.slice(), L: R.LWT_m[0], W: R.LWT_m[1], T: R.LWT_m[2], kg: R.mass_kg };
  PAN.forEach((id, i) => add(id, { kind: 'salvaged solar panel (1/4 of blueprint roof)', L: 2.95, W: .475, T: .07, c: slopeC(LANES[i], 0, 0), rpy: [0, -15, 90], mass: +(R.mass_kg / 4).toFixed(2), src: 'roof/4', p3: true, lane: i }));
  /* a chock per panel (CAIRN: screwed before the winch slackens): a clip under the panel's frame that bears on the front rail's downhill face, one screw up into the panel frame */
  const sR = (.55 - 1.45) / C15;   /* the front rail's place along the slope (-0.932) */
  PAN.forEach((id, i) => { add('chock' + (i + 1), { kind: 'panel chock (clip on the front rail)', L: .1, W: .05, T: .06, c: slopeC(LANES[i], sR - .05 - .025, -.035 - .03), rpy: [15, 0, 0], mass: .3, src: 'cairn', p3: true });
    add('chock' + (i + 1) + '_s', { kind: 'chock screw', L: .06, W: .006, T: .006, c: slopeC(LANES[i], sR - .075, -.035 + .0), rpy: [0, -75, -90], screw: true, mass: .01, src: 'cairn', p3: true, dir: [0, S15, C15].map(v => v) }); });
  /* the blueprint roof fixings F53-F56 (x 0.07 / 1.93 into the rails) go into the two outer panels; the two inner panels get two cairn screws each, into the rails at their lane centre */
  for (const i of [1, 2]) for (const [k, y] of [[1, .55], [2, 2.35]]) { const s = (y - 1.45) / C15, c = slopeC(LANES[i], s, -.0); add('roofP' + (i + 1) + '_s' + k, { kind: 'panel screw (cairn: inner lane)', L: .105, W: .008, T: .008, c: [c[0], c[1], PCS.F53.c[2] + (y > 1 ? PCS.F55.c[2] - PCS.F53.c[2] : 0)], rpy: PCS.F53.rpy.slice(), screw: true, mass: .04, src: 'cairn', p3: true, dir: PCS.F53.dir.slice() }); }
}
/* the steps of part 2 (blueprint 17-41 in CAIRN's order: arm, side beams, rails, braces, inspection, roof, shelf) */
/* ---- the end state of part 1, set straight away (part 1 is store2_build.js, &store=2) ---- */
function startState() {
  for (const id in PCS) { const P = PCS[id]; if (P.p3) continue; const f = poseOf(id); W3.grp.attach(P.root); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.root.visible = true; P.state = 'installed'; P.part1 = true; done1.add(id); done.add(id); }
  for (const f in FRAMES) { const Fr = FRAMES[f]; Fr.ang = 0; Fr.sling = 'off'; Fr.held = 'guyed+screwed'; Fr.load = 'off'; Fr.guys = []; }
  const gsAt = { W: GSP.W, GA: GSP.GA, GB: GSP.GB, GC: GSP.GC, A1: [LEGX[0], STN.F.feet], A2: [LEGX[1], STN.F.feet], A3: STN.F.back };
  for (const k in gsAt) { const g = FIX.gs[k]; g.x = gsAt[k][0]; g.y = gsAt[k][1]; g.g.position.copy(P2W([g.x, g.y, .1])); g.g.quaternion.copy(siteQ()); g.state = 'in'; }
  for (const [f, k, an] of [['R', 'RL', 'GA'], ['R', 'RR', 'GB'], ['F', 'FL', 'GC'], ['F', 'FR', 'A3']]) { const C = CORN[k], post = PCS['post' + k], a = FIX.gs[an], r = rope('guy' + k, 'rope', .008); r.top = () => P2W([C.x, C.y, post.L + DZ - .05]); r.eye = P2W([a.x, a.y, .1]); r.k = k; r.an = an; FRAMES[f].guys.push(r); }
  V.guys = 4; AF.at = 'F'; AF.ang = STN.F.erect; AF.state = 'erect'; AF.backOn = true; AF.reeved = true; AF.mode = 'pivot'; AF.hookAt = null;
  for (const k of K4) { FIX.pocket[k].visible = false; FIX.bed[k].visible = false; heapSet(k, V.vol.pocket - V.vol.back);
    const ring = part('store3_packed_' + k, a => { for (const s of [-1, 1]) { a.box(.55, .006, .075, 0, .003, s * .2375, 'dirt2'); a.box(.075, .006, .4, s * .2375, .003, 0, 'dirt2'); } }); ring.position.copy(P2W([CORN[k].x, CORN[k].y, 0])); ring.quaternion.copy(siteQ()); W3.grp.add(ring); }
  FIX.skid.visible = false; FIX.tub.visible = false;
  /* the dunnage bearers stay across the footprint, run out a little further right for the right side beam */
  FIX.dun.forEach((o, i) => { o.scale.x = 4.4 / (DUNX[1] - DUNX[0]); o.position.copy(P2W([.6, DUN[i].y, 0])); });
  for (const s of ['L', 'R']) { const t = FIX['tray' + s], xy = LAY3['tray' + s]; t.position.copy(P2W([xy[0], xy[1], 0])); LAY['tray' + s] = xy; }
}
/* part 2's pieces laid out: long ones on the ground in rows, side beams on the dunnage outboard, small ones and every screw in the two trays */
function layOut3() {
  V.trayN = { L: 0, R: 0 };
  for (const id in PCS) { const P = PCS[id]; if (!P.p3) continue; P.root.visible = false;
    if (LAY3.long[id]) { const L = LAY3.long[id], q = L[2] === 'y' ? siteQ(yawQ(PI / 2)) : siteQ(); P.root.position.copy(P2W([L[0], L[1], P.T / 2 + .01])); P.root.quaternion.copy(q); P.root.visible = true; P.state = 'laydown'; P.lay = L; continue; }
    if (LAY3.beamLaid[id] !== undefined) { P.root.position.copy(P2W([LAY3.beamLaid[id], 1.45, .02 + P.T / 2])); P.root.quaternion.copy(siteQ(bpQ([0, 0, 90]))); P.root.visible = true; P.state = 'laydown'; P.sup = true; P.sl = 'off'; continue; }
    if (/^roofP\d$/.test(id)) { P.state = 'camp'; continue; }   /* the panels come on the collector's bed, two a trip */
    P.state = 'tray'; P.tray = P.c[0] < 1 ? 'L' : 'R'; V.trayN[P.tray]++; }
  for (const id of PAN) { const P = PCS[id]; P.root.userData.kg = P.mass; }
  /* kit: two post-top sheave clamps (the side beams) */
  FIX.shv = ['A', 'B'].map(n => { const g = group('store3_sheave' + n, W3.grp); g.add(part('store3_sheave' + n + '_m', a => { a.box(.22, .05, .22, 0, .025, 0, 'iron'); a.box(.05, .6, .05, 0, .33, 0, 'iron'); a.box(.42, .05, .05, -.21, .62, 0, 'iron'); a.cyl(.06, .06, .03, 12, -.42, .58, 0, 'steel', 'z'); })); g.userData.kg = 3.2; return { g, at: null }; });
  FIX.shv.forEach((s, i) => { s.g.position.copy(P2W([-2.3, -1.3 - .35 * i, .03])); s.g.quaternion.copy(siteQ()); });
  for (const n of ['beamF', 'beamR', 'leadF', 'leadR', 'upF', 'upR']) FIX['rope_' + n] = rope(n, 'ropeD', .009);
  layRoofKit();
}
/* walk-up stands for laydown pieces: the nearest lane point facing the piece */
function standFor(P) { const L = P.lay; if (L[0] < -1 && AF.at === 'S') return [-3.2, L[1], FACE.px]; if (L[0] < -1) return [LANE.L, L[1], FACE.nx]; if (L[0] > 3.3) return [LANE.R, L[1], FACE.px]; return [3.2, L[1], FACE.nx]; }
function* fetchLong(id) { const P = PCS[id]; yield* change('grip'); const s = standFor(P); yield* goTo(s[0], s[1], s[2]);
  if (id === 'backer' && AF.at !== 'S') yield* walkTo(-1.85, s[1], FACE.nx);   /* 13.4 kg: in to 1.5 m (load chart 16 kg) */
  yield* grasp(P.root); P.state = 'grip'; if (id === 'backer' && AF.at !== 'S') yield* walkTo(LANE.L, s[1], FACE.nx); }
function* putLong(id, st, hover) { const P = PCS[id]; yield* fetchLong(id); yield* goTo(st[0], st[1], st[2]); const f = poseOf(id); yield* setAt(f.p, f.q, hover || .3); yield* letGo(); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.state = 'placed'; }
function* putSmall(id, st) { yield* goTo(st[0], st[1], st[2]); yield* place(id, poseOf(id), .25); }
function* screw(id, st) { if (st) yield* (st[3] ? walkTo(st[0], st[1], st[2]) : goTo(st[0], st[1], st[2])); yield* driveIn(id, poseOf(id), dirW(PCS[id].dir)); }
const set3 = (st, ...ids) => ids.map(id => [id, st]);

/* ---- step 1: the crane arm fitted ---- */
function* fitCrane() { const s = LAY3.craneStand; yield* goTo(s[0], s[1], FACE.px); yield* change('grip'); yield* turnTo(hangQ());
  const st = FIX.craneStand.position.clone();
  note('The crab lays its old arm on the stand: the boom down on the rests, the locking pins pulled, the arm lifted off its top mount.');
  yield* hand(st.clone().add(new T.Vector3(0, 1.0, 0))); yield* hand(st.clone().add(new T.Vector3(0, .7, 0)), .4); yield* wait(.5);
  yield* toBay(DM.tool || 'grip');
  ARM.boom.visible = false; ARM.wrist.visible = false; ARM.post.visible = false; FIX.oldArm.visible = true; V.oldArmOff = true; yield* wait(1);
  note('The telescopic crane arm goes on the same top mount: turret down onto the pins, pins pushed home, the quarter-turn coupler locked; the four outriggers bolt to the chassis.');
  FIX.craneKit.visible = false; CR.fitted = true; CR.turret.visible = true; CR.outer.visible = true; CR.inner.visible = true; CR.coupler.visible = true; V.craneFitted = V.t; yield* wait(1);
  yield* fromBay('grip');
  note('Outriggers down (1.5 m span), the arm run out to its full 2.6 m and back, outriggers up: ready.');
  yield* outriggers(true); const m = mountW(), out = m.clone().add(dirW([1, 0, 0]).multiplyScalar(1.9)).add(new T.Vector3(0, Math.sqrt(2.6 * 2.6 - 1.9 * 1.9) - 1e-4, 0)); yield* hand(out, .6); const d = DM.hand.distanceTo(m); V.fullReach = +d.toFixed(3); yield* wait(.6); yield* stow(); yield* outriggers(false); }

/* ---- ropes are threaded, never conjured (owner, 8 Dec): the crab carries the rope end from point to point - by its own arm where the point is in normal reach, by the crane arm (outriggers down) above that;
   the segment behind the end is drawn from the last point it passed to the tool tip; each rope is site kit, counted ---- */
const THR = { cur: null };
/* an approach or lift-off point pulled back inside the arm's reach (the arm never runs past its rated length) */
const inReach = p => { const m = mountW(), d = p.distanceTo(m), R = armMax() - .002; return d > R ? p.clone().sub(m).setLength(R).add(m) : p; };
const tipW = () => DM.hand.clone().sub(new T.Vector3(0, TLEN.grip, 0));
function* threadRope(name, legs) { const segs = []; yield* change('grip'); let from = null;
  for (let i = 0; i < legs.length; i++) { const L = legs[i]; if (L.pre) yield* walkTo(L.pre[0], L.pre[1], L.pre[2]); if (L.st) { const h = siteXY(); if (hyp(h[0] - L.st[0], h[1] - L.st[1]) > .02 || Math.abs(wrap(CRAB.yaw - V.syaw - L.st[2])) > .01) yield* (L.st[3] ? walkTo(L.st[0], L.st[1], L.st[2]) : goTo(L.st[0], L.st[1], L.st[2])); }
    const p = L.pt(); yield* turnTo(hangQ()); yield* hand(inReach(p.clone().add(new T.Vector3(0, TLEN.grip + (L.a === undefined ? .25 : L.a), 0)))); yield* hand(p.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4); yield* wait(.25);
    if (THR.cur) { setRope(THR.cur.r, THR.cur.from, p); segs.push(THR.cur.r); } from = p; THR.cur = { from, r: rope(name + '_t' + i, 'ropeD', .009) }; }
  THR.cur.r.m.visible = false; THR.cur = null; yield* hand(inReach(DM.hand.clone().add(new T.Vector3(0, .3, 0)))); V.ropesThreaded = V.ropesThreaded || []; V.ropesThreaded.push({ name, points: legs.length, at: V.t }); return segs; }
function threadTick() { if (THR.cur) setRope(THR.cur.r, THR.cur.from, tipW()); }

/* ---- step 2: a side beam on the winch ---- */
const sideOfBeam = id => id === 'sideL' ? 'L' : 'R';
function beamPose(id, t, lift, inX) {   /* t: 0 laid flat outboard -> 1 at its slope over the cleats (outboard); lift: metres above that; inX: 0..1 swung in over the cleats */
  const P = PCS[id], out = id === 'sideL' ? LAY3.beamLaid.sideL - P.c[0] : LAY3.beamLaid.sideR - P.c[0], lc = [P.c[0] + out, 1.45, .02 + P.T / 2], fc = [P.c[0] + out * (1 - inX), P.c[1], P.c[2] + .06], c = lc.map((v, i) => v + (fc[i] - v) * t);
  c[2] += lift; return { p: P2W(c), q: siteQ(bpQ([0, -15 * t, 90])) }; }
function beamEnd(id, sgn) { const P = PCS[id]; P.root.updateMatrixWorld(true); const m = P.root.children[0]; return m.localToWorld(new T.Vector3(0, 0, 0)).clone().add(new T.Vector3(1, 0, 0).applyQuaternion(P.root.quaternion.clone().multiply(axesQ())).multiplyScalar(sgn * 1.35)).add(new T.Vector3(0, P.T / 2, 0)); }
const sheavePt = (k, x) => P2W([x, CORN[k].y, PCS['post' + k].L + DZ + .58]);
function* fitSheaves(side) { const ks = side === 'L' ? ['FL', 'RL'] : ['FR', 'RR'];
  for (let i = 0; i < 2; i++) { const k = ks[i], S = FIX.shv[i], top = P2W([CORN[k].x, CORN[k].y, PCS['post' + k].L + DZ]); yield* change('grip');
    if (S.at) { const s = PROBESTAND[S.at]; yield* goTo(s[0], s[1], s[2]); } else { const l = W3.site.worldToLocal(S.g.position.clone()); yield* goTo(LANE.L, -l.z, FACE.nx); }
    const bp_ = S.g.position.clone(); bp_.onPlank = true; yield* grasp(S.g, !!S.at, bp_); if (S.at) yield* stow();
    const s2 = PROBESTAND[k]; yield* goTo(s2[0], s2[1], s2[2]); const q = siteQ(side === 'L' ? null : yawQ(PI)); yield* setAt(top, q, .12); yield* letGo(); S.g.position.copy(top); S.g.quaternion.copy(q); S.at = k; V.sheaves = (V.sheaves || 0) + 1; }
}
function beamRopes(id) { const ks = id === 'sideL' ? ['FL', 'RL'] : ['FR', 'RR'], x = id === 'sideL' ? -.42 : 2.42, P = PCS[id], on = P.sl === 'on';
  const lead = AF.wh.localToWorld(new T.Vector3(-.4, .05, 0));
  setRope(FIX.rope_beamF, on ? sheavePt(ks[0], x) : null, on ? beamEnd(id, -1) : null); setRope(FIX.rope_beamR, on ? sheavePt(ks[1], x) : null, on ? beamEnd(id, 1) : null);
  setRope(FIX.rope_leadF, on ? lead : null, P2W([CORN[ks[0]].x, CORN[ks[0]].y, .05])); setRope(FIX.rope_leadR, on ? lead : null, P2W([CORN[ks[1]].x, CORN[ks[1]].y, .05]));
  setRope(FIX.rope_upF, on ? P2W([CORN[ks[0]].x, CORN[ks[0]].y, .05]) : null, sheavePt(ks[0], x)); setRope(FIX.rope_upR, on ? P2W([CORN[ks[1]].x, CORN[ks[1]].y, .05]) : null, sheavePt(ks[1], x)); }
function* sideBeam(id) { const P = PCS[id], side = sideOfBeam(id), lane = side === 'L' ? LANE.L : LANE.R, face = side === 'L' ? FACE.px : FACE.nx, W = AF.W;
  const shimId = side === 'L' ? 'sideShimL' : 'sideShimR', fs = side === 'L' ? ['F25', 'F26', 'F27'] : ['F28', 'F29', 'F30'];
  yield* putSmall(shimId, [lane, .35, face]); yield* screw(fs[0], [lane, .35, face]);
  yield* fitSheaves(side);
  /* the sling: a choker round each beam end, on the two winch lines */
  note('The two winch lines are threaded: from the winch drum along the ground to a block at each post foot, up the post by the crane arm over the sheave, and down to a choker round each beam end.');
  const ks = side === 'L' ? ['FL', 'RL'] : ['FR', 'RR'], sx = side === 'L' ? -.42 : 2.42, lead = () => AF.wh.localToWorld(new T.Vector3(-.4, .05, 0)), segsAll = [];
  for (let j = 0; j < 2; j++) { const k = ks[j], foot = () => P2W([CORN[k].x, CORN[k].y, .05]), sg = j ? 1 : -1;
    segsAll.push(...(yield* threadRope('beam' + side + k, [{ pt: lead, st: [3.0, 1.45, FACE.px] }, { pt: foot, st: PROBESTAND[k] }, { pt: () => sheavePt(k, sx) }, { pt: () => beamEnd(id, sg), st: [lane, CORN[k].y > 1 ? 2.3 : .6, face] }]))); }
  for (const r of segsAll) r.m.visible = false;   /* the same path is drawn from here on by the live lines */
  P.sl = 'on'; yield* stow();
  yield* dock(); note('Take the slack. Trial lift: 50 mm, then pause and check the winch anchor and the post shoes.');
  const anch0 = FIX.gs.W.g.position.clone(); let lift = 0; P.state = 'hung'; P.sup = false;
  yield* runDrive(dt => { lift = Math.min(.05, lift + .05 * dt); const b = beamPose(id, 0, lift, 0); P.root.position.copy(b.p); P.root.quaternion.copy(b.q); W.wound += .05 * dt; return lift >= .05; });
  yield* wait(1.5); const mv = FIX.gs.W.g.position.distanceTo(anch0); V.trials.push({ what: id, mm: +(lift * 1000).toFixed(1), paused: 1.5, anchorsMoved: mv, at: V.t }); if (mv > .002) throw new Error('the winch anchor moved');
  note('Trial lift held 1.5 s; anchor still. Lifting on: the ' + (side === 'L' ? 'left' : 'right') + ' beam (' + P.mass.toFixed(1) + ' kg) rises and takes its slope, outboard of the cleats.');
  let t = 0; yield* runDrive(dt => { t = Math.min(1, t + .12 * dt); const b = beamPose(id, t, .05 * (1 - t), 0); P.root.position.copy(b.p); P.root.quaternion.copy(b.q); W.wound += .2 * dt; return t >= 1; });
  yield* undock();
  /* the arm swings the hanging beam in over the cleats (the winch holds the weight, brake on): a sideways push, not a lift */
  yield* goTo(lane, 1.45, face); yield* change('grip'); const c0 = topOf(P.root); P.state = 'push'; yield* grasp(P.root, true, new T.Vector3(c0.c.x, c0.top - .0, c0.c.z)); P.state = 'push';
  note('Brake on, the beam hangs: the crane arm swings it ' + Math.abs(BEAMOUT[id] * 100).toFixed(0) + ' cm in over the hanger cleats (the winch carries its weight).');
  let k = 0; const h0 = DM.hand.clone(); DM.held = null; DM.heldOff = null; yield until(dt => { k = Math.min(1, k + .4 * dt); const b = beamPose(id, 1, 0, k); P.root.position.copy(b.p); P.root.quaternion.copy(b.q); DM.hand.copy(h0).add(b.p.clone().sub(beamPose(id, 1, 0, 0).p)); DM.handT.copy(DM.hand); return k >= 1; });
  yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); P.state = 'hung';
  yield* dock(); note('Lowered 60 mm onto the two hanger cleats: it sits on them by itself. Drive stops, brake on.');
  let z = 0; yield* runDrive(dt => { z = Math.min(1, z + .5 * dt); const b = beamPose(id, 1, 0, 1); b.p.add(new T.Vector3(0, -.06 * z, 0)); P.root.position.copy(b.p); P.root.quaternion.copy(b.q); W.wound -= .06 * dt; return z >= 1; });
  const f = poseOf(id); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.sup = true; P.state = 'placed'; P.load = 'off';
  yield* undock(); yield* goTo(lane, 1.45, face); yield* change('grip'); yield* turnTo(hangQ()); const tag = P2W([side === 'L' ? -.75 : 2.75, 1.45, .05]);
  yield* hand(tag.clone().add(new T.Vector3(0, .3 + TLEN.grip, 0))); yield* hand(tag.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4);
  if (!P.sup) throw new Error('sling release under load'); P.sl = 'off'; note('Release line pulled: both chokers drop off the beam ends. Now the screws, from within 2.0 m.'); yield* hand(tag.clone().add(new T.Vector3(0, .5, 0)));
  yield* screw(fs[1], [lane, .3, face]); yield* screw(fs[2], [side === 'L' ? -1.0 : 3.0, 2.55, face]);
}

/* ---- step 5: inspection, probe lowered until it touches each post top; guys off one at a time ---- */
const PROBESTAND = { FL: [-1.0, .45, FACE.nx], RL: [-1.0, 2.9, FACE.nx], FR: [3.0, .45, FACE.px], RR: [3.0, 2.9, FACE.px] };   /* the crab stands with its back to the post: the arm reaches back over its own body, within 1.0 m */
function* probePost(k) { const s = PROBESTAND[k]; yield* goTo(s[0], s[1], s[2]); yield* change('probe'); yield* turnTo(hangQ());
  const P = PCS['post' + k], C = CORN[k]; P.root.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(P.root), top = bb.max.y, cen = bb.getCenter(new T.Vector3());
  const over = new T.Vector3(cen.x, top + TLEN.probe + .12, cen.z); yield* hand(over); let contact = false;
  yield until(dt => { const tip = DM.hand.y - TLEN.probe; if (tip <= top + 1e-4) { contact = true; return true; } DM.handT.copy(DM.hand); DM.handT.y = Math.max(top + TLEN.probe, DM.hand.y - .08 * dt); DM.hand.copy(DM.handT); return false; });
  yield* wait(.4); const tl = W3.site.worldToLocal(new T.Vector3(DM.hand.x, DM.hand.y - TLEN.probe, DM.hand.z)), rep = pieceReport('post' + k);
  const r = { k, contact, top: +(tl.y - V.sbase).toFixed(4), want: +(P.c[2] + P.L / 2).toFixed(4), off: +hyp(tl.x - C.x, -tl.z - C.y).toFixed(4), tiltDeg: +rep.tiltDeg.toFixed(4), at: V.t, bracesIn: braceCount() };
  V.plumb.push(r); note('Probe on the ' + k + ' post: contact at ' + r.top.toFixed(3) + ' m, ' + (r.off * 1000).toFixed(1) + ' mm off its footing centre: plumb.'); yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); }
const braceCount = () => ['braceLF', 'braceLR', 'braceRF', 'braceRR', 'rearBraceL', 'rearBraceR'].filter(id => PCS[id].state === 'installed').length;
function* guyOff(r) { const a = FIX.gs[r.an], st = { GA: [-.35, -1.4, FACE.py], GB: [3.2, 4.3, FACE.nx], GC: [-1.3, 3.6, FACE.px], A3: [2.1, -2.0, FACE.nx] }[r.an];
  yield* goTo(st[0], st[1], st[2]); yield* change('grip'); yield* turnTo(hangQ()); const eye = P2W([a.x, a.y, .1]);
  yield* hand(eye.clone().add(new T.Vector3(0, .4 + TLEN.grip, 0))); yield* hand(eye.clone().add(new T.Vector3(0, TLEN.grip, 0)), .4); yield* wait(.3);
  const Fr = Object.values(FRAMES).find(F => F.guys.includes(r)); Fr.guys.splice(Fr.guys.indexOf(r), 1); r.m.visible = false; V.guys--;
  V.guysOff.push({ k: r.k, at: V.t, bracesIn: braceCount(), plumbDone: V.plumb.length }); note('Frame guy at the ' + r.k + ' post unhooked and coiled (' + V.guys + ' left).'); yield* hand(eye.clone().add(new T.Vector3(0, .5, 0))); }

/* ======== the panels and what holds them (owner, 8 Dec): every move of a panel is made by something visibly holding it ========
   camp rack (still) -> crane arm pushing it lengthwise onto the collector's bed -> collector bed, strapped -> crane arm pushing it onto the trestle rack -> trestles (still)
   -> A-frame hook (two-leg sling on two lugs) on the winch -> the jib trolley, hauled by its line -> the hook on the winch, down onto both rails -> the winch line round the
   plank sheave, drawing it sideways along the rails -> rails, chock and screws (still). P.holder names the holder every tick; panelHolders() checks it. */
const CAMP = { y: 7.3, gap: 2.4 };
const BAYS = [-3.4, -.4, 2.0, 4.4], bayX = j => BAYS[j];   /* bay j holds PORDER[j]; the crab's lanes (x -1.35 and 3.2) and each bay's own walkway (bay x + 1.2) stay clear of every rack */
const W2P = w => { const l = W3.site.worldToLocal(w.clone()); return [l.x, -l.z, l.y - V.sbase]; };
const colSide = () => { const s = Math.sin(V.syaw), c = Math.cos(V.syaw); return Math.sign(new T.Vector3(s, 0, c).dot(dirW([0, 1, 0]))) || 1; };   /* the collector's local z that is blueprint +y while it faces -y */
const FLATQ = () => siteQ(bpQ([0, 0, 90]));
const bedLp = () => new T.Vector3(0, CB.BY + .037, .275 * colSide());   /* the panel's place on the bed: lengthwise, its centre .275 m behind the collector's middle */
function parkW(bx, by, lp) { const w = P2W([bx, by, 0]), y = groundY(w.x, w.z) + .02, c = Math.cos(V.syaw), s = Math.sin(V.syaw); return new T.Vector3(w.x + lp.x * c + lp.z * s, y + lp.y, w.z - lp.x * s + lp.z * c); }
const COLBACK = .9;   /* the collector's body reaches 0.90 m behind its middle (measured: model box -0.898) */
function rackPose(j) { const c = W2P(parkW(bayX(j), CAMP.y, bedLp())), D = COLBACK + .12 + 1.475 - .275; return { c: [c[0], c[1] + D, c[2]], D }; }
const setPanelBp = (P, c) => { P.root.position.copy(P2W(c)); P.root.quaternion.copy(FLATQ()); };
/* lifting lugs (CAIRN 8 Dec): two eyes on short stand-offs on the panel's top face, 0.17 m either side of its centre line, 0.03 m uphill of its centre of mass.
   The eyes stand 0.112 m off the mid-plane, so the hung panel settles with its centre of mass under the ring at 15 deg (0.03 / tan 15 = 0.112): it hangs at the roof's own slope. */
const LUG = { s: .03, h: .03 / Math.tan(15 * Math.PI / 180), x: .17 };
function panelFrame(i) { const L = panelLive(i), x = LANES[i] + (L.dx || 0), dy = L.up[0] - L.lo[0], dz = L.up[1] - L.lo[1], n = hyp(dy, dz), d = [dy / n, dz / n], nn = [-d[1], d[0]]; return { x, up: L.up, lo: L.lo, d, n: nn }; }
function cogBp(i) { const f = panelFrame(i); return [f.x, (f.up[0] + f.lo[0]) / 2 + .035 * f.n[0], (f.up[1] + f.lo[1]) / 2 + .035 * f.n[1]]; }
function lugBp(i, s) { const f = panelFrame(i), c = cogBp(i); return [f.x + s * LUG.x, c[1] + LUG.s * f.d[0] + LUG.h * f.n[0], c[2] + LUG.s * f.d[1] + LUG.h * f.n[1]]; }
const lugW = (i, s) => P2W(lugBp(i, s));
const SLING = { A: { leg: .35 } };   /* the A-frame's two-leg sling, stored on its hook from the start: 0.35 m legs, latched hooks on the lug eyes, a release line on the latches */
const RINGUP = Math.sqrt(SLING.A.leg ** 2 - LUG.x ** 2);
function ringOver(i) { const a = lugW(i, -1), b = lugW(i, 1); return a.add(b).multiplyScalar(.5).add(new T.Vector3(0, RINGUP, 0)); }

/* ---- kit for the roof. Camp: panel rack (4 bays), two cargo straps. Side feed (CAIRN 8 Dec, every item counted with its source and its history, __store3.kit()):
   1.5 m jib with its trolley (a sheave on a timber saddle) and its haul line, bolted to the A-frame head on the ground; the two-leg sling on the hook;
   a trestle pick rack (two scaffold trestles) at x -0.53; the right-end plank clamped across the rails (sheave, rope saddle, cleat) with the tag line and the release line;
   two screwed stop blocks on the rails at the right end. ---- */
const KIT = {};
const kitLog = (n, s) => { if (KIT[n]) KIT[n].hist.push(s + ' (t ' + Math.round(V.t) + ' s)'); };
const TRX = -.53, TRY = [.3, 2.6], TRTOP = CB.BY + .02 + .002, TRZ = TRTOP + .035;   /* the trestles' tops at the collector's bed height: the panel slides across level */
const PLX = 2.1, PLY = 1.45, RAILTOP = y => PCS.railF.c[2] + PCS.railF.T / 2 + (y - PCS.railF.c[1]) * Math.tan(rad(15)), PLTOP = () => RAILTOP(PLY) + .05, SHZ = 2.85, SADZ = 2.98, UPY = 1.39;
const STOPX = 1.975;
function layRoofKit() {
  FIX.rack = PORDER.map((id, j) => { const rc = rackPose(j), g = group('store3_prack' + j, W3.grp), top = P2W([rc.c[0], rc.c[1], rc.c[2] - .035]); g.position.copy(top); g.quaternion.copy(siteQ());
    for (const dy of [-.95, .95]) { const w = P2W([rc.c[0], rc.c[1] + dy, 0]), h = top.y - groundY(w.x, w.z); g.add(part('store3_prack' + j + (dy > 0 ? 'f' : 'n'), a => { a.box(.62, .06, .08, 0, -.03, -dy, 'scaffold'); a.box(.06, h - .06, .06, -.27, -.06 - (h - .06) / 2, -dy, 'scaffold2'); a.box(.06, h - .06, .06, .27, -.06 - (h - .06) / 2, -dy, 'scaffold2'); })); }
    const P = PCS[id]; P.bay = j; setPanelBp(P, rc.c); P.root.visible = true; P.state = 'rack'; P.holder = 'rack'; return g; });
  FIX.straps = [0, 1].map(k => ({ r: rope('strap' + k, 'yellow', .012), on: false, coil: part('store3_strapcoil' + k, a => { a.cyl(.05, .05, .035, 10, 0, .018, 0, 'yellow'); a.cyl(.02, .02, .036, 8, 0, .018, 0, 'dark'); }) }));
  FIX.straps.forEach(S => { S.coil.visible = false; W3.grp.add(S.coil); });
  FIX.slings = { A: { L: rope('slingA_L', 'red', .008), R: rope('slingA_R', 'red', .008), on: null } };
  FIX.trolRope = rope('trolley', 'ropeD', .01);
  const kit = (name, kg, src, build, at, q) => { const g = group('store3_' + name, W3.grp); g.add(part('store3_' + name + '_m', build)); g.userData.kg = kg; g.position.copy(P2W(at)); g.quaternion.copy(q || siteQ()); KIT[name] = { kg, src, hist: ['laid out at [' + at[0] + ', ' + at[1] + ']'] }; return g; };
  FIX.jib = kit('jib', 8, 'plank stock: 1.6 m timber, steel head clamp, end pulley', a => { a.box(1.6, .08, .07, .7, 0, 0, 'scaffold'); a.box(.16, .1, .16, 0, -.03, 0, 'iron'); a.cyl(.03, .03, .05, 10, 1.47, .065, 0, 'steel', 'z'); a.cyl(.03, .03, .05, 10, -.06, .065, 0, 'steel', 'z'); }, [-2.9, -3.3, .1]);
  FIX.trolley = part('store3_trolley_m', a => { a.box(.14, .02, .1, 0, .05, 0, 'iron'); a.box(.12, .09, .012, 0, 0, .045, 'iron'); a.box(.12, .09, .012, 0, 0, -.045, 'iron'); a.cyl(.045, .045, .025, 12, 0, -.02, 0, 'steel', 'z'); }); FIX.trolley.name = 'store3_trolley'; FIX.jib.add(FIX.trolley);
  KIT.trolley = { kg: 2, src: 'plank stock: a sheave on a timber saddle, riding the jib', hist: ['on the jib from the start'] }; FIX.trolleyA = TRX - STN.S.o[0]; FIX.trolley.position.set(FIX.trolleyA, -.07, 0);
  KIT.sling = { kg: 1.5, src: 'existing: the A-frame two-leg sling', hist: ['on the A-frame hook from the start'] };
  KIT.haul = { kg: .6, src: 'rope stock: the trolley haul line (endless, over the jib\'s end pulleys)', hist: ['on the jib from the start'] };
  const tq = siteQ(), trestle = a => { a.box(.5, .06, .08, 0, -.03, 0, 'scaffold'); for (const sx of [-.22, .22]) { a.box(.05, TRTOP - .1, .05, sx, -.06 - (TRTOP - .1) / 2, 0, 'scaffold2'); a.box(.06, .04, .4, sx, -TRTOP + .02, 0, 'scaffold2'); } };
  FIX.tres = [0, 1].map(j => kit('trestle' + j, 6, 'scaffold stock: a trestle', trestle, [4.4, -2.4 - .55 * j, TRTOP], tq));
  const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -rad(15));
  FIX.plank = kit('plank', 7, 'plank stock: clamp plank across the rails, an upright with a sheave, a rope saddle and a cleat', a => { const up = SADZ - PLTOP();
    a.box(.1, .05, 2.1, 0, -.025, 0, 'scaffold', rad(15)); for (const s of [-1, 1]) a.box(.12, .1, .03, 0, s * .9 * Math.tan(rad(15)) - .08, -s * .9, 'iron', rad(15));
    a.box(.06, up, .06, 0, up / 2, -(UPY - PLY), 'scaffold2'); a.cyl(.06, .06, .03, 14, 0, SHZ - PLTOP(), 0, 'steel', 'z'); a.box(.1, .02, .05, 0, up + .01, -(UPY - PLY), 'steelD'); a.box(.05, .03, .1, .09, 2.6 - PLTOP(), -(UPY - PLY), 'iron'); }, [4.4, -3.6, .06], siteQ(tilt));
  FIX.stops = [0, 1].map(j => kit('stop' + j, .6, 'timber offcut, two screws', a => { a.box(.05, .05, .12, 0, .025, 0, 'scaffold2'); a.cyl(.006, .006, .01, 6, 0, .052, .03, 'steel'); a.cyl(.006, .006, .01, 6, 0, .052, -.03, 'steel'); }, [4.4, -1.5 - .3 * j, 0]));
  for (const n of ['tagA', 'tagB', 'relA', 'relB', 'bA', 'bW', 'bB', 'hIn', 'hOut', 'hBack', 'hTail']) FIX['rope_' + n] = rope(n, /^h/.test(n) ? 'rope' : /^b/.test(n) ? 'ropeD' : 'yellow', /^b/.test(n) ? .01 : .006);
  KIT.tagline = { kg: .3, src: 'rope stock: the tag line, tied to the hook line 0.5 m above the hook', hist: ['coiled at the plank'] };
  KIT.relline = { kg: .3, src: 'rope stock: the release line on the sling latches', hist: ['coiled at the plank'] };
  V.bight = 'line'; V.haul = null;
}
/* the straps' anchors on the bed's two edges, either side of the panel's slot */
const STRAPZ = [-.4, .4];
const strapLp = (k, side) => new T.Vector3(side * .46, CB.BY + .004, bedLp().z + STRAPZ[k]);
function coilsOn() { if (!COL.ready || !FIX.straps || V.coilsOn) return; V.coilsOn = true; FIX.straps.forEach((S, k) => { S.coil.visible = true; toCargo(S.coil, colW(strapLp(k, -1)), colQ()); }); }
/* the jib on the A-frame head: along the station's jib direction, on top of the head (blueprint: head + 0.09 m up the A-frame) */
function jibPose(at, ang) { const g = afBp(at, ang), X = dirW(g.jd), Y = dirW(g.up), Z = new T.Vector3().crossVectors(X, Y).normalize(); const Y2 = new T.Vector3().crossVectors(Z, X).normalize();
  return { p: P2W(g.head).add(Y2.clone().multiplyScalar(.09)), q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y2, Z)), X, Y: Y2 }; }
const trolleyW = () => { FIX.jib.updateMatrixWorld(true); return FIX.jib.localToWorld(new T.Vector3(FIX.trolleyA, -.09, 0)); };   /* the trolley's sheave, under the jib */
const jibEndW = k => { FIX.jib.updateMatrixWorld(true); return FIX.jib.localToWorld(new T.Vector3(k ? 1.47 : -.06, .065, 0)); };
const plankW = (dy, z) => P2W([PLX, PLY + dy, z]);
const SADW = () => plankW(UPY - PLY, SADZ + .02), CLEATW = () => P2W([PLX + .12, UPY, 2.6]), SHTOP = () => P2W([PLX, PLY, SHZ + .066]), SHBOT = () => P2W([PLX, PLY, SHZ - .066]), SHR = () => P2W([PLX + .066, PLY, SHZ]);
const legCleatW = () => P2W(afBp(AF.at, AF.ang).grip).add(dirW([-1, 0, 0]).multiplyScalar(.07));
/* the hook line's bight point (where the tag line is tied, 0.5 m above the hook) */
function bightW() { const h = AF.hookAt; if (!h) return null; if (V.bight === 'sheave') return SHR(); if (V.bight === 'hand') return tipW(); if (V.bight === 'tag') return V.bightP.clone();
  const t = trolleyW(), d = t.clone().sub(h), L = d.length(); return h.clone().add(d.setLength(Math.min(.5, L * .5))); }
/* while the hook pulls sideways: the ring on the leg toward the sheave (left leg taut), the hook block just past it */
function sideRing(i) { const l = lugW(i, -1), u = SHBOT().sub(l).normalize(); return l.add(u.multiplyScalar(SLING.A.leg)); }
function poseRoofKit() { if (!FIX.straps) return; coilsOn();
  if (FIX.jibOn) { const f = jibPose(AF.at, AF.ang); FIX.jib.position.copy(f.p); FIX.jib.quaternion.copy(f.q); }
  FIX.trolley.position.set(FIX.trolleyA, -.07, 0);
  if (FIX.jibOn && AF.hookIdle) AF.hookAt = trolleyW().add(new T.Vector3(0, -AF.hookIdle, 0));
  if (V.ringSide) AF.hookAt = sideRing(V.ringSide.lane);
  for (let k = 0; k < 2; k++) { const S = FIX.straps[k], A = () => colW(strapLp(k, -1)), B = () => colW(strapLp(k, 1)); if (S.on === true) setRope(S.r, A(), B()); else if (S.on === 'hand') setRope(S.r, A(), tipW()); else setRope(S.r, null); }
  { const G = FIX.slings.A, ring = AF.hookAt && FIX.jibOn ? AF.hookAt : null;
    for (const s of ['L', 'R']) { const sg = s === 'L' ? -1 : 1, P = G.on, end = !ring ? null : G[s + 'at'] === 'hand' ? tipW() : P && G[s + 'at'] === 'lug' ? lugW(P.lane, sg) : ring.clone().add(new T.Vector3(sg * .1, -SLING.A.leg * .9, 0));
      setRope(G[s], ring && end ? ring : null, end); } }
  /* the hook line: trolley -> hook, or round the plank's sheave as a bight; the tag line from the bight point over the saddle to the cleat (or the crab's hand) */
  const on = FIX.jibOn && AF.hookAt && FIX.plankOn, b = on ? bightW() : null, tail = V.tagHand ? tipW() : CLEATW(), rtail = V.relHand ? tipW() : CLEATW();
  if (on && V.bight !== 'line') { setRope(AF.hookRope, null); setRope(FIX.rope_bA, trolleyW(), V.bight === 'sheave' ? SHTOP() : b); setRope(FIX.rope_bW, V.bight === 'sheave' ? SHTOP() : null, SHBOT()); setRope(FIX.rope_bB, V.bight === 'sheave' ? SHBOT() : b, AF.hookAt); }
  else { setRope(FIX.rope_bA, null); setRope(FIX.rope_bW, null); setRope(FIX.rope_bB, null); }
  setRope(FIX.rope_tagA, on ? b : null, SADW()); setRope(FIX.rope_tagB, on ? SADW() : null, tail);
  setRope(FIX.rope_relA, on ? AF.hookAt.clone().add(new T.Vector3(0, -.04, 0)) : null, SADW()); setRope(FIX.rope_relB, on ? SADW() : null, rtail);
  /* the trolley haul line: endless, from its tail at the A-frame leg cleat (or the crab's hand) up to the jib's head-end pulley, to the trolley, on to the tip pulley and back along the jib */
  const hj = FIX.jibOn && AF.state === 'erect';
  setRope(FIX.rope_hTail, hj ? (V.haul ? tipW() : legCleatW()) : null, jibEndW(0)); setRope(FIX.rope_hIn, hj ? jibEndW(0) : null, trolleyW()); setRope(FIX.rope_hOut, hj ? trolleyW() : null, jibEndW(1)); setRope(FIX.rope_hBack, hj ? jibEndW(1).add(new T.Vector3(0, .04, 0)) : null, jibEndW(0).add(new T.Vector3(0, .04, 0)));
}
/* ---- camp: the collector backs up to the panel's bay; the crane arm pushes the panel lengthwise onto the bed in strokes; two straps over it ---- */
function* panelTrip(id) { const P = PCS[id], j = P.bay, bx = bayX(j), rc = rackPose(j);
  V.trips = (V.trips || 0) + 1; note('The collector goes to the panel rack at camp and backs up to bay ' + (j + 1) + ', its bed level with the rack top.');
  yield* colGo([[LAY3.colPark[0], CAMP.y - 1.5], [bx, CAMP.y - 1.5]]); yield* colGo([[bx, CAMP.y]], FACE.ny, true);
  const n = Math.ceil(rc.D / .75), st = rc.D / n; let cy = rc.c[1]; const zc = rc.c[2], gp = () => P2W([bx + .2, cy + 1.35, zc + .035]), wx = bx + 1.2;
  note('The crane arm pushes panel ' + id.slice(-1) + ' (44 kg) lengthwise off its bay onto the bed: ' + n + ' strokes of ' + (st * 100).toFixed(0) + ' cm; it slides on the rack and the bed, never lifted.');
  const far = rc.c[1] + 1.475 + .9; yield* goTo(wx, LANE.rear + .2, FACE.py); yield* walkTo(wx, far, FACE.ny);
  for (let k = 0; k < n; k++) { yield* walkTo(wx, cy + 1.35 + .35, FACE.ny); yield* change('grip'); yield* turnTo(hangQ());
    yield* hand(gp().add(new T.Vector3(0, TLEN.grip + .15, 0))); yield* hand(gp().add(new T.Vector3(0, TLEN.grip, 0)), .3); yield* wait(.2);
    P.holder = 'push'; P.state = 'push'; let s = 0; const y0 = cy;
    yield until(dt => { s = Math.min(st, s + .2 * dt); cy = y0 - s; setPanelBp(P, [bx, cy, zc]); DM.hand.copy(gp().add(new T.Vector3(0, TLEN.grip, 0))); DM.handT.copy(DM.hand); return s >= st; });
    yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); P.holder = 'rack'; P.state = 'rack'; }
  toCargo(P.root, P.root.position.clone(), P.root.quaternion.clone()); P.holder = 'bedLoose'; P.state = 'collector';
  /* straps: from the coil on the far edge, over the panel, hooked on the near edge */
  yield* walkTo(wx, CAMP.y + .275, FACE.ny); yield* walkTo(wx, CAMP.y + .275, FACE.nx);
  for (let k = 0; k < 2; k++) yield* strap(k, true, [wx, CAMP.y + .275, FACE.nx]);
  P.holder = 'bed'; note('Two straps over the panel, hooked on both bed edges.'); yield* walkTo(wx, rc.c[1] + 1.475 + .9, FACE.py); }
function* strap(k, on, st) { const S = FIX.straps[k], A = () => colW(strapLp(k, -1)).add(new T.Vector3(0, .03, 0)), B = () => colW(strapLp(k, 1)).add(new T.Vector3(0, .03, 0));
  { const h = siteXY(); if (hyp(h[0] - st[0], h[1] - st[1]) > .02) yield* goTo(st[0], st[1], st[2]); } yield* change('grip'); yield* turnTo(hangQ());
  const over = () => { const a = A(), b = B(); return a.add(b).multiplyScalar(.5).add(new T.Vector3(0, .25, 0)); };
  if (on) { yield* hand(A().add(new T.Vector3(0, TLEN.grip + .15, 0))); yield* hand(A().add(new T.Vector3(0, TLEN.grip, 0)), .3); S.on = 'hand'; yield* hand(over().add(new T.Vector3(0, TLEN.grip, 0))); yield* hand(B().add(new T.Vector3(0, TLEN.grip + .1, 0))); yield* hand(B().add(new T.Vector3(0, TLEN.grip, 0)), .3); S.on = true; S.coil.visible = false; yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); V.strapsOn = (V.strapsOn || 0) + 1; }
  else { yield* hand(B().add(new T.Vector3(0, TLEN.grip + .1, 0))); yield* hand(B().add(new T.Vector3(0, TLEN.grip, 0)), .3); S.on = 'hand'; yield* hand(over().add(new T.Vector3(0, TLEN.grip, 0))); yield* hand(A().add(new T.Vector3(0, TLEN.grip + .1, 0))); yield* hand(A().add(new T.Vector3(0, TLEN.grip, 0)), .3); S.on = false; S.coil.visible = true; yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); } }

/* ======== THE SIDE FEED (CAIRN 8 Dec, the ruled method) ========
   The front header's top is level with the front rail's top (2.19), so a panel cannot come in from the front, and a rear feed is too high for the 3.4 m A-frame.
   So the A-frame is taken down at the front, carried round piece by piece and stood again at station S off the store's LEFT end (feet (-0.85, -0.05) and (-0.85, 2.95),
   legs along y, head (-0.85, 1.45, 3.4), back guy to (-2.6, 1.45)), with a 1.5 m jib bolted to its head (fitted on the ground before raising) whose trolley carries the hook.
   Per panel: the collector brings it strapped and the crane arm slides it onto a trestle pick rack at x -0.53; hook on the lugs, trial lift 50 mm, the panel settles to 15 deg and
   rises to travel height (centre 2.75 m); the trolley, hauled by its line, carries it along the jib over lane 1 (x 0.2875); it is set down on both rails (centre of mass between
   them) and its chock clipped to the front rail and screwed into its frame (the chock rides the rail with it). Then the winch line is turned round the sheave on the plank
   clamped across the rails' right end (a bight drawn there by the tag line): the winch draws the panel sideways along the rails into its lane - lanes fill 4, 3, 2, 1 (the first
   against the stop blocks, each next against its neighbour). Screws; the release line drops the sling off the lugs; the bight comes off the sheave; the hook goes home. */
const SFX = { lie: STN.F.out };
const travelDz = () => 2.75 - slopeC(0, 0, 0)[2];   /* travel height: the panel's centre at 2.75 m, 0.28 m over its place on the rails */
/* a panel's underside ends (y, z) and its x offset, for a lift state */
function trestlePose(i, th, lugY) { /* on the front trestle's top edge (y TRY[0]), tilted th, sliding so the lugs' y is lugY */
  const E = [TRY[0], TRTOP], c = Math.cos(th), s = Math.sin(th), d = [c, s], n = [-s, c];
  const sAlong = 1.505 - (lugY - E[0] + (LUG.h + .035) * s) / c;   /* the underside point on the edge, measured from the lower end */
  const lo = [E[0] - sAlong * d[0], E[1] - sAlong * d[1]]; return { lo, up: [lo[0] + 2.95 * d[0], lo[1] + 2.95 * d[1]], dx: TRX - LANES[PCS[PAN[i]].lane] }; }
function* doLift(i, f, rate, holder) { const P = PCS[PAN[i]], W = AF.W; P.holder = holder || 'hook'; let k = 0; yield* runDrive(dt => { k = Math.min(1, k + rate * dt); P.live = f(k); W.wound += .1 * dt; return k >= 1; }); }
function* outFront() { const h = siteXY(); if (h[1] > LANE.front + .05 && h[1] < 3.2 && h[0] > -.2 && h[0] < 2.2) yield* walkTo(h[0], LANE.front, FACE.ny); }
function* toInside(x, y, face) { yield* outFront(); const h = siteXY(); if (Math.abs(h[0] - x) > .02 || Math.abs(h[1] - LANE.front) > .02) yield* goTo(x, LANE.front, FACE.py); yield* walkTo(x, y, FACE.py); if (face !== undefined && face !== FACE.py) yield* walkTo(x, y, face); }
function* toRight(y, face) { yield* outFront(); yield* goTo(LANE.R, y, face === undefined ? FACE.nx : face); }
function* toHaul() { yield* outFront(); const h = siteXY(); if (h[0] > -.9) { yield* goTo(LANE.R, LANE.front, FACE.nx); yield* leg(LANE.L, LANE.front); } yield* leg(LANE.L, HAULST[1]); yield* walkTo(HAULST[0], HAULST[1], FACE.px); }
const HAULST = [-1.55, .6];
function* dockS() { yield* toRight(1.45); yield* dock(); }

/* ---- the A-frame moved from the front to station S ---- */
function* afCarry(n, take, put) { const pc = AF.pc[n]; for (const w of take) yield* leg(w[0], w[1], w[2]); yield* change('grip'); pc.state = 'loose'; yield* grasp(pc.root, false, topOf(pc.root).c); return pc; }
function* afSet(n, at, ang, path) { const pc = AF.pc[n]; for (const w of path) yield* leg(w[0], w[1], w[2]); const f = afPoseOf(n, at, ang); yield* setAt(f.p, f.q, .3); yield* letGo(); pc.state = at === 'S' ? 'on' : 'temp'; V.afMoves.push(n + ' ' + at); }
function* moveAFtoS() { const W = AF.W;
  LANE.L = -1.55; V.sideX = -.9; V.cross = LANE.front;
  yield* tiltAF(SFX.lie, 'The A-frame comes down: the crab takes it by its left leg and lowers it outward in front of the store (its feet turn on the anchor heads; the back guy goes slack).');
  AF.reeved = false; note('The winch rope is run off the head sheave and wound in; the back guy is unhooked and coiled.'); yield* hookBackGuy(false); AF.mode = 'apart';
  for (const n in AF.pc) AF.pc[n].state = 'temp'; AF.at = 'S'; AF.ang = STN.S.lying;   /* from here each piece is moved by the crab; S is where they go */
  /* A3 (the back guy's anchor) first: pulled and driven again at S's back-guy point */
  note('The back-guy anchor is pulled and screwed in again at the new station, 1.75 m left of the store.'); yield* pullScrew('A3', [1, -1.25, FACE.ny]);
  yield* leg(1, LANE.front); yield* leg(LANE.L, LANE.front); yield* leg(LANE.L, 1.45); yield* groundScrewHeld('A3', STN.S.back[0], STN.S.back[1], [-1.55, 1.45, FACE.nx]);
  /* the head and the bar: straight to their places at S (lying) */
  note('Pins out: the head fitting (4 kg) is carried to station S.'); yield* afCarry('head', [[LANE.L, LANE.front], [1, LANE.front], [1, -2.75, FACE.ny]]); yield* afSet('head', 'S', 90, [[1, LANE.front], [LANE.L, LANE.front], [LANE.L, 1.45], [-3.1, 1.45, FACE.nx]]);
  note('The cross bar (3.6 kg) is carried to station S.'); yield* afCarry('bar', [[LANE.L, 1.45], [LANE.L, LANE.front], [1, LANE.front], [1, -1.05, FACE.ny]]); yield* afSet('bar', 'S', 90, [[1, LANE.front], [LANE.L, LANE.front], [LANE.L, 1.45], [-1.45, 1.45, FACE.nx]]);
  /* the legs onto the ground in front while their anchors move */
  for (const [n, tx, ty, fc] of [['legL', -2.2, -2.3, FACE.nx], ['legR', -2.2, -2.75, FACE.px]]) { note('The ' + (n === 'legL' ? 'left' : 'right') + ' leg (13.5 kg) is lifted off its anchor and laid on the ground at the front.');
    yield* afCarry(n, n === 'legL' ? [[LANE.L, 1.45], [LANE.L, LANE.front], [1, LANE.front], [1, -2.1, fc]] : [[1, LANE.front], [1, -2.1, fc]]); yield* leg(1, LANE.front); yield* leg(-2.2, LANE.front); yield* walkTo(-2.2, LANE.front, FACE.ny);
    yield* setAt(P2W([tx, ty, .06]), siteQ(), .3); yield* letGo(); AF.pc[n].state = 'temp'; V.afMoves.push(n + ' down'); }
  note('The two foot anchors are pulled and screwed in again at the new feet.');
  yield* pullScrew('A1', [LANE.L, -.4, FACE.px]); yield* walkTo(LANE.L, -.05, FACE.px); yield* groundScrewHeld('A1', STN.S.o[0], STN.S.o[1] - 1.5, [LANE.L, -.05, FACE.px]);
  yield* leg(LANE.L, LANE.front); yield* leg(LANE.R, LANE.front); yield* pullScrew('A2', [LANE.R, -.4, FACE.nx]); yield* leg(LANE.R, LANE.rear); yield* leg(LANE.L, LANE.rear); yield* leg(LANE.L, 2.95, FACE.px); yield* groundScrewHeld('A2', STN.S.o[0], STN.S.o[1] + 1.5, [LANE.L, 2.95, FACE.px]);
  for (const [n, sy] of [['legL', -2.75], ['legR', -2.75]]) { yield* leg(LANE.L, LANE.front); yield* leg(-2.2, LANE.front); yield* walkTo(-2.2, -1.6, FACE.ny); yield* change('grip'); yield* grasp(AF.pc[n].root, false, topOf(AF.pc[n].root).c);
    yield* leg(-2.2, LANE.front); yield* leg(LANE.L, LANE.front); if (n === 'legL') yield* afSet(n, 'S', 90, [[-2.55, -.6, FACE.py]]); else yield* afSet(n, 'S', 90, [[LANE.L, 3.55], [-2.55, 3.55, FACE.ny]]); }
  /* the jib, with its trolley and haul line, bolted to the head on the ground: lying, it points straight up */
  note('The jib (1.5 m, with its trolley and haul line) is bolted to the head on the ground: two clamp bolts.');
  yield* leg(LANE.L, LANE.front); yield* leg(-2.2, LANE.front); yield* walkTo(-2.2, -2.3, FACE.ny); yield* change('grip'); yield* grasp(FIX.jib, false, FIX.jib.localToWorld(new T.Vector3(.7, .04, 0))); kitLog('jib', 'carried to the lying A-frame head');
  yield* leg(-2.2, LANE.front); yield* leg(LANE.L, LANE.front); yield* leg(LANE.L, 1.45); yield* walkTo(-3.05, 1.45, FACE.nx);
  { const f = jibPose('S', 90); yield* setAt(f.p, f.q, .3); yield* letGo(); FIX.jibOn = true; kitLog('jib', 'bolted to the A-frame head (lying, at station S)'); kitLog('trolley', 'on the jib, bolted to the head'); }
  AF.mode = 'pivot'; AF.state = 'lying'; AF.reeved = true; FIX.hbeamOn = true; AF.reeveT = true; AF.hookIdle = .3; note('Pinned: feet on the new anchor heads, bar and head; the winch rope is run over the head sheave, along the jib to the trolley sheave; the hook with its sling hangs from it.');
  V.ropesThreaded = V.ropesThreaded || []; V.ropesThreaded.push({ name: 'winch line over head and jib to the trolley', points: 3, at: V.t });
  yield* tiltAF(STN.S.erect, 'The crab raises the A-frame by its left leg at station S, the jib over the store\'s left end.');
  yield* hookBackGuy(true); kitLog('sling', 'on the hook at station S'); yield* leg(-1.3, 2.2); yield* leg(-1.3, .8); yield* leg(LANE.L, .8); yield* leg(LANE.L, LANE.front);   /* out under the back guy where it is high, clear of the feet */
  yield* dockS(); note('Rear PTO docked. No-load test: the drive turns the drum, it stops, the brake holds.'); let e = 0; yield* runDrive(dt => { W.wound += .3 * dt; e += dt; return e > 1; }); yield* undock();
}
/* ---- the trestles at x -0.53, the plank across the rails' right end, the two stop blocks ---- */
function* fitSideKit() {
  for (const j of [0, 1]) { note('A trestle (scaffold stock) goes up at the store\'s left end, under where the jib will pick.'); const g = FIX.tres[j]; yield* toRight(-2.4 - .55 * j, FACE.px);
    yield* change('grip'); yield* grasp(g, false); yield* walkTo(LANE.R, LANE.front, FACE.nx); yield* toInside(.67, TRY[j], FACE.nx); yield* setAt(P2W([TRX, TRY[j], TRTOP]), siteQ(), .25); yield* letGo(); kitLog('trestle' + j, 'stood at [' + TRX + ', ' + TRY[j] + ']'); yield* outFront(); }
  note('The plank goes across the rails\' right end and is clamped: its upright carries the sheave for the side pull, a rope saddle and a cleat.');
  yield* toRight(-3.6, FACE.px); yield* change('grip'); yield* grasp(FIX.plank, false); yield* goTo(LANE.R, PLY, FACE.nx);
  yield* setAt(P2W([PLX, PLY, PLTOP()]), siteQ(), .25); yield* letGo(); FIX.plankOn = true; kitLog('plank', 'clamped across the rails at x ' + PLX);
  note('The tag line and the release line are run from the hook over the plank\'s saddle and made fast on its cleat.'); V.ropesThreaded.push({ name: 'tag line', points: 2, at: V.t }, { name: 'release line', points: 2, at: V.t }); kitLog('tagline', 'run from the hook line over the saddle to the cleat'); kitLog('relline', 'run from the sling latches over the saddle to the cleat');
  for (const j of [0, 1]) { note('A stop block is screwed to the ' + (j ? 'rear' : 'front') + ' rail at the right end: the first panel stops against it.'); const g = FIX.stops[j], y = j ? PCS.railR.c[1] : PCS.railF.c[1];
    yield* goTo(LANE.R, -1.5 - .3 * j, FACE.px); yield* change('grip'); yield* grasp(g, false); yield* goTo(LANE.R, y, FACE.nx);
    const q = siteQ(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), rad(15))); yield* setAt(P2W([STOPX, y, RAILTOP(y)]), q, .2); yield* letGo(); yield* change('driver'); yield* turnTo(hangQ());
    const sp = P2W([STOPX, y, RAILTOP(y) + .06]); yield* hand(sp.clone().add(new T.Vector3(0, TLEN.driver + .2, 0))); yield* hand(sp.clone().add(new T.Vector3(0, TLEN.driver, 0)), .3); yield* wait(.6); yield* hand(sp.clone().add(new T.Vector3(0, TLEN.driver + .25, 0))); kitLog('stop' + j, 'screwed to the ' + (j ? 'rear' : 'front') + ' rail at x ' + STOPX); }
}
/* ---- one panel: from the collector's bed to its lane ---- */
function* panelSide(id, last) { const P = PCS[id], i = PAN.indexOf(id), t = P.lane, W = AF.W, x0 = LANES[0];
  note('The collector brings panel ' + id.slice(-1) + ' strapped on its bed and backs up to the trestles at the store\'s left end.');
  { const c = colXY(); yield* colGo([[c[0], CAMP.y - 1.5], [LAY3.colPark[0], CAMP.y - 1.5], [LAY3.colPark[0], -3.4], [TRX, -3.4]], FACE.px); }
  yield* colGo([[TRX, COLAT]], FACE.ny, true);
  /* straps off, from inside the store's front bay */
  const ST = [.67, colXY()[1] + .275, FACE.nx];
  note('Straps off: unhooked from the near edge, carried back over the panel to their coils.'); yield* toInside(ST[0], ST[1], ST[2]); V.cross = LANE.front;
  for (let k = 0; k < 2; k++) yield* strap(k, false, ST);
  /* the crane arm slides it lengthwise off the bed onto the trestles, in strokes, never lifting it */
  COL.cargo.delete(P.root); P.holder = 'bedLoose'; const c0 = W2P(P.root.position), cE = [TRX, 1.45, TRZ], D = cE[1] - c0[1], n = Math.ceil(D / .75), st = D / n; let cy = c0[1];
  const at = y => { const k = (y - c0[1]) / D; return [c0[0] + (cE[0] - c0[0]) * k, y, c0[2] + (cE[2] - c0[2]) * k]; }, gp = () => { const c = at(cy); return P2W([TRX + .2, cy - 1.35, c[2] + .035]); };
  note('The crane arm pushes the panel (44 kg) lengthwise off the bed onto the trestles: ' + n + ' strokes of ' + (st * 100).toFixed(0) + ' cm; it slides, never lifted.');
  yield* leg(ST[0], cy - 1.35 - .35, FACE.py);
  for (let k = 0; k < n; k++) { yield* walkTo(ST[0], cy - 1.35 - .35, FACE.py); yield* change('grip'); yield* turnTo(hangQ());
    yield* hand(gp().add(new T.Vector3(0, TLEN.grip + .15, 0))); yield* hand(gp().add(new T.Vector3(0, TLEN.grip, 0)), .3); yield* wait(.2);
    P.holder = 'push'; let s = 0; const y0 = cy;
    yield until(dt => { s = Math.min(st, s + .2 * dt); cy = y0 + s; setPanelBp(P, at(cy)); DM.hand.copy(gp().add(new T.Vector3(0, TLEN.grip, 0))); DM.handT.copy(DM.hand); return s >= st - 1e-9; });
    yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); P.holder = 'bedTrestle'; }
  setPanelBp(P, cE); P.holder = 'trestle'; P.state = 'trestle'; V.panelOff = Math.max(V.panelOff || 0, P.root.position.distanceTo(P2W(cE)));
  P.live = trestlePose(i, 0, 1.45 + LUG.s);
  note('On the trestles. The collector goes back for the next panel.'); yield* outFront(); yield* colGo([[TRX, -3.4], [LAY3.colPark[0], -3.4], LAY3.colPark], FACE.ny);
  /* the hook down from the trolley over the lugs; the crab hooks the sling's legs on them */
  yield* dockS(); const t0 = trolleyW(); AF.hookIdle = null; const h0 = AF.hookAt.clone(), tgt = ringOver(i);
  note('Drive on, brake off: the hook comes down from the trolley to above the panel\'s lugs.'); { let k = 0; const L = h0.distanceTo(tgt); yield* runDrive(dt => { k = Math.min(1, k + .5 * dt / L); AF.hookAt = h0.clone().lerp(tgt, k); W.wound -= .5 * dt; return k >= 1; }); }
  yield* undock(); yield* toInside(.67, 1.45, FACE.nx); yield* change('grip'); yield* turnTo(hangQ()); const G = FIX.slings.A; G.on = P;
  for (const s of ['L', 'R']) { const sg = s === 'L' ? -1 : 1, r = ringOver(i); yield* hand(r.clone().add(new T.Vector3(sg * .1, -SLING.A.leg * .9 + TLEN.grip, 0))); G[s + 'at'] = 'hand'; const l = lugW(i, sg); yield* hand(l.clone().add(new T.Vector3(0, TLEN.grip + .12, 0))); yield* hand(l.clone().add(new T.Vector3(0, TLEN.grip, 0)), .3); G[s + 'at'] = 'lug'; yield* hand(DM.hand.clone().add(new T.Vector3(0, .15, 0))); }
  P.hook = 'on'; note('Sling on both lugs (latched).'); yield* stow(); yield* outFront();
  /* trial lift: the upper end rises 50 mm as the panel tips on the front trestle's edge; pause; then it settles to 15 deg and rises clear to travel height */
  yield* dockS(); P.state = 'hung'; P.sup = false; V.panelPhase = 'lift'; const th15 = rad(15), pv = k => trestlePose(i, th15 * k, 1.45 + LUG.s * (1 - k)), up0 = pv(0).up[1];
  let kT = 0; while (pv(kT).up[1] - up0 < .05) kT += .0005;
  note('Trial lift: the upper end up 50 mm, pause, check the anchors.'); const an0 = ['W', 'A1', 'A2', 'A3'].map(nm => FIX.gs[nm].g.position.clone());
  yield* doLift(i, k => pv(kT * k), .5); yield* wait(1.5);
  const mv = Math.max(...['W', 'A1', 'A2', 'A3'].map((nm, j) => FIX.gs[nm].g.position.distanceTo(an0[j]))); V.trials.push({ what: id, mm: +((P.live.up[1] - up0) * 1000).toFixed(1), paused: 1.5, anchorsMoved: mv, at: V.t }); if (mv > .002) throw new Error('an anchor moved');
  note('Held. The panel tips on the front trestle to 15 deg, its centre of mass under the hook, then rises clear to travel height (centre 2.75 m).');
  yield* doLift(i, k => pv(kT + (1 - kT) * k), .12);
  const L15 = P.live, fin = panelEnds(i, 0), dzT = (fin.lo[1] + travelDz()) - L15.lo[1], dyT = fin.lo[0] - L15.lo[0];
  if (Math.abs(dyT) > 1e-6) throw new Error('the hung panel is not over its lane line (' + dyT.toFixed(4) + ')');
  yield* doLift(i, k => ({ lo: [L15.lo[0], L15.lo[1] + dzT * k], up: [L15.up[0], L15.up[1] + dzT * k], dx: L15.dx }), .25); yield* undock(); const dzD = travelDz();
  /* the trolley hauled along the jib to over lane 1 */
  note('The crab hauls the trolley line: the trolley runs out along the jib and carries the panel over the store\'s left end to above lane 1.');
  yield* toHaul(); yield* change('grip'); yield* turnTo(hangQ()); const cl = legCleatW(); yield* hand(cl.clone().add(new T.Vector3(0, TLEN.grip + .1, 0))); yield* hand(cl.clone().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.haul = 'out';
  { const a0 = FIX.trolleyA, a1 = x0 - STN.S.o[0], Lt = P.live, h0 = DM.hand.clone(); let k = 0; P.holder = 'trolley';
    yield until(dt => { k = Math.min(1, k + .12 * dt); FIX.trolleyA = a0 + (a1 - a0) * k; P.live = { lo: Lt.lo, up: Lt.up, dx: (TRX + (x0 - TRX) * k) - LANES[t] }; DM.hand.copy(h0).add(new T.Vector3(0, -.5 * k, 0)); DM.handT.copy(DM.hand); return k >= 1; }); }
  yield* hand(cl.clone().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.haul = null; yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); V.trolleyMoves = (V.trolleyMoves || 0) + 1; kitLog('trolley', 'hauled out over lane 1 with ' + id);
  /* set down on both rails at lane 1 */
  yield* dockS(); note('The winch lowers the panel onto both rails at lane 1: its centre of mass between the rails.'); { const Lt = P.live; yield* doLift(i, k => ({ lo: [Lt.lo[0], Lt.lo[1] - dzD * k], up: [Lt.up[0], Lt.up[1] - dzD * k], dx: Lt.dx }), .2); }
  P.holder = 'rails'; P.sup = true; P.onRails = true; yield* undock();
  /* the chock clipped to the front rail under the panel and screwed up into its frame: it rides the rail with the panel */
  const sh = () => dirW([1, 0, 0]).multiplyScalar(P.live.dx || 0), cp = poseOf('chock' + (t + 1)), sp = poseOf('chock' + (t + 1) + '_s');
  yield* goTo(x0, -.95, FACE.py); yield* place('chock' + (t + 1), { p: cp.p.clone().add(sh()), q: cp.q }, .15); yield* driveIn('chock' + (t + 1) + '_s', { p: sp.p.clone().add(sh()), q: sp.q }, dirW(PCS['chock' + (t + 1) + '_s'].dir));
  P.rides = ['chock' + (t + 1), 'chock' + (t + 1) + '_s']; P.chocked = V.t; note('Chock clipped on the front rail and screwed into the panel frame.');
  if (t !== 0) {
    /* the side pull: slack, the tag line draws a bight of the hook line to the plank, the bight goes round the sheave */
    yield* dockS(); note('Slack paid out; the crab pulls the tag line at the plank: a bight of the hook line comes across to the plank\'s sheave.'); { let e = 0; yield* runDrive(dt => { e += dt; W.wound -= .6 * dt; return e > 3; }); } yield* undock();
    yield* goTo(LANE.R, PLY, FACE.nx); yield* change('grip'); yield* turnTo(hangQ()); const sd = SADW(); yield* hand(CLEATW().add(new T.Vector3(0, TLEN.grip + .05, 0))); yield* hand(CLEATW().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.tagHand = true;
    { const b0 = bightW(); V.bightP = b0.clone(); V.bight = 'tag'; const end = sd.clone().add(new T.Vector3(-.05, -.05, 0)), hh = DM.hand.clone(); let k = 0; const L = b0.distanceTo(end);
      yield until(dt => { k = Math.min(1, k + .4 * dt / L); V.bightP = b0.clone().lerp(end, k); DM.hand.copy(hh).add(new T.Vector3(0, -.3 * k, 0)).add(dirW([1, 0, 0]).multiplyScalar(.2 * k)); DM.handT.copy(DM.hand); return k >= 1; }); }
    yield* hand(CLEATW().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.tagHand = false; yield* hand(V.bightP.clone().add(new T.Vector3(0, TLEN.grip + .03, 0)), .3); V.bight = 'hand'; yield* hand(SHR().add(new T.Vector3(.05, TLEN.grip, 0)), .3); V.bight = 'sheave'; yield* hand(DM.hand.clone().add(new T.Vector3(.2, .25, 0)));
    V.ropesThreaded.push({ name: 'hook line round the plank sheave (' + id + ')', points: 1, at: V.t });
    /* the winch draws it along the rails into its lane */
    yield* dockS(); note('Drive on: the winch, through the plank\'s sheave, draws the panel sideways along both rails into lane ' + (t + 1) + '.'); P.line = 'side'; V.sideP = P;
    { const r0 = AF.hookAt.clone(), r1 = sideRing(i); let k = 0; yield* runDrive(dt => { k = Math.min(1, k + 1.5 * dt); AF.hookAt = r0.clone().lerp(r1, k); W.wound += .1 * dt; return k >= 1; }); }
    V.ringSide = P; P.holder = 'side'; { const d0 = P.live.dx, Lt = P.live; let k = 0; yield* runDrive(dt => { k = Math.min(1, k + .12 * dt / Math.abs(d0)); P.live = { lo: Lt.lo, up: Lt.up, dx: d0 * (1 - k) }; W.wound += .12 * dt; return k >= 1; }); }
    P.holder = 'rails'; yield* undock(); note('In lane ' + (t + 1) + ', against ' + (t === 3 ? 'the stop blocks' : 'panel ' + (t + 2)) + '. Brake on.'); }
  P.live = Object.assign({}, P.live, { dx: 0 }); P.rides = null; for (const r of ['chock' + (t + 1), 'chock' + (t + 1) + '_s']) { const f = poseOf(r); PCS[r].root.position.copy(f.p); PCS[r].root.quaternion.copy(f.q); }
  /* screws, then the release line: the sling's latches open and its legs drop off the lugs; the bight comes off the sheave; the hook goes home */
  yield* panelScrews(id);
  yield* dockS(); { let e = 0; yield* runDrive(dt => { e += dt; W.wound -= .2 * dt; return e > .6; }); } P.load = 'off'; yield* undock();
  note('The release line pulled at the cleat: the sling\'s two latches open and its legs drop off the lugs.'); yield* goTo(LANE.R, PLY, FACE.nx); yield* change('grip'); yield* turnTo(hangQ());
  yield* hand(CLEATW().add(new T.Vector3(0, TLEN.grip + .05, 0))); yield* hand(CLEATW().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.relHand = true; yield* hand(DM.hand.clone().add(new T.Vector3(.05, -.25, 0)), .3);
  if (!P.sup) throw new Error('sling off under load'); G.Lat = null; G.Rat = null; G.on = null; P.hook = 'off'; P.line = null; V.sideP = null;
  { const ring = V.ringSide ? AF.hookAt.clone() : null; V.ringSide = null; if (ring) AF.hookAt = ring; }
  yield* hand(CLEATW().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.relHand = false; kitLog('sling', 'released off ' + id + ' by the release line');
  if (V.bight === 'sheave') { note('The crab lifts the bight off the plank\'s sheave.'); yield* hand(SHR().add(new T.Vector3(.05, TLEN.grip, 0)), .3); V.bight = 'hand'; const bp = SADW().add(new T.Vector3(-.15, -.1, 0)); yield* hand(bp.clone().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.bightP = bp; V.bight = 'tag'; yield* hand(DM.hand.clone().add(new T.Vector3(.2, .3, 0))); }
  yield* stow(); yield* dockS(); note('The winch takes in: the hook with its sling comes back to the trolley.');
  { const h0 = AF.hookAt.clone(), b0 = V.bight === 'tag' ? V.bightP.clone() : null; let k = 0; yield* runDrive(dt => { k = Math.min(1, k + .25 * dt); const tg = trolleyW().add(new T.Vector3(0, -.3, 0)); AF.hookAt = h0.clone().lerp(tg, k); if (b0) { const bl = AF.hookAt.clone().add(trolleyW().sub(AF.hookAt).setLength(Math.min(.5, trolleyW().distanceTo(AF.hookAt) * .5))); V.bightP = b0.clone().lerp(bl, Math.min(1, k * 2)); } W.wound += .25 * dt; return k >= 1; }); }
  V.bight = 'line'; AF.hookIdle = .3; yield* undock();
  if (!last) { note('The crab hauls the trolley back along the jib over the trestles.'); yield* toHaul(); yield* change('grip'); yield* turnTo(hangQ()); const cl2 = legCleatW(); yield* hand(cl2.clone().add(new T.Vector3(0, TLEN.grip + .1, 0))); yield* hand(cl2.clone().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.haul = 'in';
    { const a0 = FIX.trolleyA, a1 = TRX - STN.S.o[0], h0 = DM.hand.clone(); let k = 0; yield until(dt => { k = Math.min(1, k + .15 * dt); FIX.trolleyA = a0 + (a1 - a0) * k; DM.hand.copy(h0).add(new T.Vector3(0, -.5 * k, 0)); DM.handT.copy(DM.hand); return k >= 1; }); }
    yield* hand(cl2.clone().add(new T.Vector3(0, TLEN.grip, 0)), .3); V.haul = null; yield* hand(DM.hand.clone().add(new T.Vector3(0, .2, 0))); V.trolleyMoves++; }
  P.state = 'placed'; P.holder = 'rails'; { const f = poseOf(id); V.panelSnap = Math.max(V.panelSnap || 0, P.root.position.distanceTo(f.p)); } V.panelPhase = null; }
const COLAT = 1.45 - 2.22 - .275;   /* the collector's middle when the panel on its bed is 2.22 m short of the trestles (as at the camp rack) */
function* panelScrews(id) { const i = PCS[id].lane, x = LANES[i];
  if (i === 3) { yield* goTo(LANE.R, .55, FACE.nx); yield* screw('F54'); yield* goTo(2.9, 2.35, FACE.nx); yield* screw('F56'); return; }
  const f = i === 0 ? ['F53', 'F55'] : [id + '_s1', id + '_s2'], sx = i === 0 ? .07 : x;
  yield* goTo(sx, -.95, FACE.py); yield* screw(f[0]); yield* goTo(sx, 3.75, FACE.ny); yield* screw(f[1]); yield* goTo(LANE.R, 3.75, FACE.nx); }
/* the lift and the panels' poses */
function panelPoseBp(i, up, lo) { const x = LANES[i], cx = [x, (up[0] + lo[0]) / 2, (up[1] + lo[1]) / 2], a = Math.atan2(up[1] - lo[1], up[0] - lo[0]) * 180 / PI; const n = [-(up[1] - lo[1]), up[0] - lo[0]], nl = hyp(n[0], n[1]); cx[1] += n[0] / nl * .035; cx[2] += n[1] / nl * .035; return { p: P2W(cx), q: siteQ(bpQ([0, -a, 90])) }; }
function panelEnds(i, s0) { const u = slopeC(LANES[i], s0 + 1.475, -.035), l = slopeC(LANES[i], s0 - 1.475, -.035); return { up: [u[1], u[2]], lo: [l[1], l[2]] }; }
function panelLive(i) { const P = PCS[PAN[i]]; return P.live || Object.assign(panelEnds(i, 0), { dx: 0 }); }
function posePanels() { for (let i = 0; i < 4; i++) { const P = PCS[PAN[i]]; if (!P.live || !P.root) continue; const f = panelPoseBp(i, P.live.up, P.live.lo); if (P.live.dx) f.p.add(dirW([1, 0, 0]).multiplyScalar(P.live.dx)); P.root.position.copy(f.p); P.root.quaternion.copy(f.q);
    if (P.rides) for (const r of P.rides) { const g = poseOf(r); PCS[r].root.position.copy(g.p.add(dirW([1, 0, 0]).multiplyScalar(P.live.dx || 0))); PCS[r].root.quaternion.copy(g.q); } }
  const hung = FIX.slings && FIX.slings.A.on; if (hung && AF.hookAt && V.panelPhase === 'lift' && !V.ringSide && hung.hook === 'on' && hung.holder !== 'rails' && hung.holder !== 'side') AF.hookAt = ringOver(hung.lane);
  poseRoofKit(); }
/* every tick: a panel may only move while held by something that moves it (owner: no move without a holder); on the rails it moves only sideways along them, only on the side line;
   its centre of mass over its support whenever it rests (tipBad); nothing of a panel inside the headers, the A-frame or the jib */
function panelHolders() { if (!V.started) return; const cm = COL.grp ? COL.grp.position.clone() : null, colMoved = V.colPrev && cm ? (cm.distanceTo(V.colPrev) > 1e-5 || Math.abs(COL.yaw - V.colYaw) > 1e-6) : false; V.colPrev = cm; V.colYaw = COL.yaw;
  for (const id of PAN) { const P = PCS[id]; if (!P.root || !P.root.visible) continue; const p = P.root.position.clone(), q = P.root.quaternion.clone(), pr = P.prevPose; P.prevPose = { p, q };
    const h = P.holder || 'none';
    if (h === 'trestle' || h === 'rails' || h === 'bedTrestle') { const c = W2P(P.root.position); V.tipChecks = (V.tipChecks || 0) + 1; const okT = h === 'bedTrestle' ? (c[1] >= COLAT - .7 && c[1] <= TRY[1]) : h === 'trestle' ? (c[1] >= TRY[0] - 1e-6 && c[1] <= TRY[1] + 1e-6 && Math.abs(c[0] - TRX) <= .25) : (c[1] >= PCS.railF.c[1] && c[1] <= PCS.railR.c[1] && c[0] >= PCS.railF.c[0] - PCS.railF.L / 2 && c[0] <= PCS.railF.c[0] + PCS.railF.L / 2);
      if (!okT) { V.tipBad = (V.tipBad || 0) + 1; if (!V.tipWhat) V.tipWhat = id + ' on ' + h + ' centre ' + c.map(v => v.toFixed(3)); } }
    if (!pr) continue; V.holdChecks = (V.holdChecks || 0) + 1; const d = p.distanceTo(pr.p), a = q.angleTo(pr.q); V.holdSeen = V.holdSeen || {}; V.holdSeen[h] = (V.holdSeen[h] || 0) + 1;
    if (d <= .001 && a <= .001) continue;
    V.holdMoves = V.holdMoves || {}; V.holdMoves[h] = (V.holdMoves[h] || 0) + 1;
    const W = AF.W, drv = W.drive || V.drivePrev, ok = h === 'push' ? !!DM.handT : h === 'bed' ? colMoved : h === 'hook' ? (drv && !!AF.hookAt) : h === 'trolley' ? !!V.haul : h === 'side' ? (drv && V.bight === 'sheave' && V.sideP === P) : false;
    if (!ok) { V.holdBad = (V.holdBad || 0) + 1; V.holdBadBy = V.holdBadBy || {}; V.holdBadBy[h] = (V.holdBadBy[h] || 0) + 1; if (!V.holdWhat) V.holdWhat = id + ' moved ' + (d * 1000).toFixed(1) + ' mm / ' + (a * 180 / PI).toFixed(2) + ' deg held by ' + h + ' (step ' + V.stepNo + ') ' + V.say.slice(0, 60); } }
  /* sideways on the rails: every move along the rails only (blueprint x), no turn */
  for (const id of PAN) { const P = PCS[id], pr = P.sidePrev, p = P.root.position.clone(), q = P.root.quaternion.clone(); P.sidePrev = { p, q }; if (!pr || P.line !== 'side') continue;
    const u = dirW([1, 0, 0]), dv = p.clone().sub(pr.p), off = dv.clone().sub(u.clone().multiplyScalar(dv.dot(u))).length(), a = q.angleTo(pr.q); V.railChecks = (V.railChecks || 0) + 1;
    if (off > 1e-4 || a > 1e-4) { V.railBad = (V.railBad || 0) + 1; if (!V.railWhat) V.railWhat = id + ' off the rail line ' + (off * 1000).toFixed(2) + ' mm'; } }
  V.drivePrev = AF.W.drive; }
/* panels against the headers, the A-frame (legs, bar, head) and the jib: points through each panel's box (8 cm grid) inside any of them (shrunk 5 mm) */
function panelThru() { if (!V.started) return; const obs = [['headerF', PCS.headerF.root], ['headerR', PCS.headerR.root]]; for (const n in AF.pc) if (AF.pc[n].state === 'on') obs.push(['af_' + n, AF.pc[n].root]); if (FIX.jibOn) obs.push(['jib', FIX.jib]);
  const v = new T.Vector3(); for (const id of PAN) { const P = PCS[id]; if (!P.root.visible || !P.live) continue; P.root.updateMatrixWorld(true); const m = P.root.children[0], b = new T.Box3(new T.Vector3(-P.L / 2, -P.W / 2, -P.T / 2), new T.Vector3(P.L / 2, P.W / 2, P.T / 2)); V.panThruChecks = (V.panThruChecks || 0) + 1;
    for (const [nm, o] of obs) { o.updateMatrixWorld(true); o.traverse(mm => { if (!mm.isMesh) return; const g = mm.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().expandByScalar(-.005); const M = new T.Matrix4().copy(mm.matrixWorld).invert().multiply(m.matrixWorld);
      const nx = 37, ny = 6, nz = 2; for (let a = 0; a <= nx; a++) for (let c = 0; c <= ny; c++) for (let e = 0; e <= nz; e++) { v.set(b.min.x + (b.max.x - b.min.x) * a / nx, b.min.y + (b.max.y - b.min.y) * c / ny, b.min.z + (b.max.z - b.min.z) * e / nz).applyMatrix4(M); if (bb.containsPoint(v)) { V.panThru = (V.panThru || 0) + 1; if (!V.panThruWhat) V.panThruWhat = id + ' in ' + nm + ' (step ' + V.stepNo + ') ' + V.say.slice(0, 60); return; } } }); } } }
/* the sling/hook rule for side beams and panels: off its supports => sling or hook on; checked every tick */
function liftRules() { if (!V.started) return; for (const id of ['sideL', 'sideR']) { const P = PCS[id]; if (P.state === 'hung' || P.state === 'push' || P.sl === 'on') { V.slingChecks++; if (!P.sup && P.sl !== 'on') { V.slingBad++; V.slingWhat = id; } } if (P.sl === 'on' || P.state === 'hung') beamRopes(id); }
  if (!PCS.sideL.sl || (PCS.sideL.sl === 'off' && PCS.sideR.sl === 'off')) for (const n of ['beamF', 'beamR', 'leadF', 'leadR', 'upF', 'upR']) setRope(FIX['rope_' + n], null);
  for (const id of PAN) { const P = PCS[id]; if (P.state === 'hung' || P.hook === 'on') { V.slingChecks++; if (!P.sup && P.hook !== 'on') { V.slingBad++; V.slingWhat = id; } } } }
/* the roof as built against the blueprint's one 'roof' piece: the four panels' outer box in the roof's own frame */
function roofCheck() { const R = V.roofBp; if (!R) return null; const pts = []; for (const id of PAN) { const P = PCS[id]; if (!P.root.visible) return null; P.root.updateMatrixWorld(true); const m = P.root.children[0];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const w = m.localToWorld(new T.Vector3(sx * P.L / 2, sy * P.W / 2, sz * P.T / 2)), l = W3.site.worldToLocal(w), b = [l.x, -l.z, l.y - V.sbase - DZ];
      const dy = b[1] - R.c[1], dz = b[2] - R.c[2]; pts.push([b[0] - R.c[0], dy * C15 + dz * S15, -dy * S15 + dz * C15]); } }
  const mn = [0, 1, 2].map(j => Math.min(...pts.map(p => p[j]))), mx = [0, 1, 2].map(j => Math.max(...pts.map(p => p[j]))), want = [[-R.W / 2, R.W / 2], [-R.L / 2, R.L / 2], [-R.T / 2, R.T / 2]];
  let worst = 0; for (let j = 0; j < 3; j++) worst = Math.max(worst, Math.abs(mn[j] - want[j][0]), Math.abs(mx[j] - want[j][1])); return { worst, mn, mx, mass: PAN.reduce((a, id) => a + PCS[id].mass, 0), bpMass: R.kg }; }

function* script() {
  /* part 1's end: the crab stands on the right lane */
  yield* doStep(STEPS[0], function* () { yield* fitCrane(); }, 'crane');
  yield* doStep(STEPS[1], function* () { yield* sideBeam('sideL'); yield* sideBeam('sideR'); }, 'beams');
  yield* doStep(STEPS[2], function* () { const IN = [1, 1.45];
    yield* putLong('railF', [IN[0], IN[1], FACE.ny], .3); yield* screw('F31', [IN[0], IN[1], FACE.ny, 'w']); yield* screw('F32', [IN[0], IN[1], FACE.ny, 'w']);
    yield* putLong('railR', [IN[0], IN[1], FACE.py], .3); yield* screw('F33', [IN[0], IN[1], FACE.py, 'w']); yield* screw('F34', [IN[0], IN[1], FACE.py, 'w']); }, 'beams');
  yield* doStep(STEPS[3], function* () {
    for (const [s, ks] of [['L', ['LF', 'LR']], ['R', ['RF', 'RR']]]) { const lane = s === 'L' ? LANE.L : LANE.R, face = s === 'L' ? FACE.px : FACE.nx;
      for (const k of ks) { const y = k[1] === 'F' ? .35 : 2.55, n0 = { LF: 35, LR: 38, RF: 41, RR: 44 }[k];
        yield* putSmall('pack' + k, [lane, y, face]); yield* screw('F' + n0, [lane, y, face]); yield* putLong('brace' + k, [lane, y, face]); yield* screw('F' + (n0 + 1), [lane, y, face]); yield* screw('F' + (n0 + 2), [lane, y, face]); } }
    for (const [s, n0] of [['L', 47], ['R', 50]]) { const st = [s === 'L' ? .5 : 1.5, 4.0, FACE.ny]; yield* putSmall('rearPack' + s, st); yield* screw('F' + n0, st); yield* putLong('rearBrace' + s, st); yield* screw('F' + (n0 + 1), st); yield* screw('F' + (n0 + 2), st); } }, 'braces');
  yield* doStep(STEPS[4], function* () { for (const k of ['FL', 'RL', 'RR', 'FR']) yield* probePost(k);
    if (V.plumb.some(r => !r.contact || r.tiltDeg > .1)) throw new Error('a post is not plumb');
    for (const r of [FRAMES.R.guys[0], FRAMES.F.guys[0], FRAMES.R.guys[1], FRAMES.F.guys[1]].filter(Boolean)) yield* guyOff(r); }, 'site');
  yield* doStep(STEPS[5], function* () { yield* moveAFtoS(); yield* fitSideKit();
    for (let j = 0; j < 4; j++) { const id = PORDER[j]; V.cross = LANE.rear; yield* panelTrip(id); yield* panelSide(id, j === 3); V.cross = LANE.front; }
    yield* toRight(1.0); V.cross = LANE.rear; }, 'roof');
  yield* doStep(STEPS[6], function* () { const IN = [1.25, 1.45, FACE.nx]; V.cross = LANE.rear;
    yield* goTo(...IN); yield* place('shim', poseOf('shim'), .2); yield* screw('F57', IN);
    yield* putLong('backer', IN, .25); for (const n of [58, 59, 60, 61]) yield* screw('F' + n, IN);
    for (const [b, n] of [['bracketF', 62], ['bracketR', 64]]) { yield* putSmall(b, IN); yield* screw('F' + n, IN); yield* screw('F' + (n + 1), IN); }
    yield* putLong('shelf', IN, .2); yield* screw('F66', IN); yield* screw('F67', IN); yield* goTo(LANE.R, 1.0, FACE.nx); V.cross = null; }, 'shelf');
  V.say = 'The stone store is built.'; V.finished = true; V.view = 'done'; aim('done', true); if (UI.card) UI.card.style.display = 'flex';
}
function runGen(S_, dt) { let guard = 0; while (S_.gen && guard++ < 80) { if (S_.wait) { if (!S_.wait.f(dt)) return; S_.wait = null; } let r; try { r = S_.gen.next(); } catch (e) { ERR('script', e); S_.gen = null; V.failed = 'the crab stopped: ' + (e && e.message); return; } if (r.done) { S_.gen = null; return; } S_.wait = r.value; } }
const prevPos = new Map();
function trackJumps() { const list = [['crab', CRAB.grp], ['collector', COL.grp], ['skid', FIX.skid]]; for (const n in AF.pc) list.push(['af_' + n, AF.pc[n].root]); for (const id in PCS) if (PCS[id].root && PCS[id].root.visible) list.push([id, PCS[id].root]); for (const k of TOOLS) list.push([k, TL[k] && TL[k].grp]);
  for (const [n, o] of list) { if (!o) continue; const p = o.getWorldPosition(new T.Vector3()), q = prevPos.get(o); if (q) { const d = hyp(p.x - q.x, p.y - q.y, p.z - q.z); if (d > V.jump) { V.jump = d; V.jumpWhat = n; V.jumpAt = (V.phase || '') + ' step ' + V.stepNo + ' stow ' + !!DM.stow + ' follow ' + !!DM.follow + ' ' + V.say.slice(0, 60); } q.x = p.x; q.y = p.y; q.z = p.z; } else prevPos.set(o, { x: p.x, y: p.y, z: p.z }); } }
/* the frames turn about their pivots; the sling rule is checked every tick: while a frame is off the dunnage and not yet held by guys + shoe screws, its sling is on */
function poseFrames() { for (const f in FRAMES) { const Fr = FRAMES[f]; Fr.tg.quaternion.copy(siteQ(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), rad(Fr.ang))));
  const off = Math.abs(Fr.ang - Fr.flat) > 1e-6; if (off || Fr.sling === 'on') { V.slingChecks++; if (off && Fr.sling !== 'on' && Fr.held !== 'guyed+screwed') { V.slingBad++; V.slingWhat = f + ' at ' + Fr.ang.toFixed(1); } }
  if (Fr.sling === 'on' && AF.hookAt && V.started) { const sp = sling(Fr); if (Math.abs(Fr.ang - Fr.flat) > 1e-6 || AF.hookAt.distanceTo(sp) < .05) AF.hookAt = sp; }
  if (Fr.guys) for (const r of Fr.guys) setRope(r, r.top(), r.eye); } }
/* nothing passes through the crab: points through every piece and kit part, in the crab's own axes, against its body box */
const bpOf = o => { const l = W3.site.worldToLocal(o.getWorldPosition(new T.Vector3())); return '[' + l.x.toFixed(2) + ',' + (-l.z).toFixed(2) + ']'; };
const tmpM = () => new T.Matrix4();
function thruCheck() { if (!CRAB.box || !CRAB.grp) return; V.thruChecks++; CRAB.grp.updateMatrixWorld(true); const inv = tmpM().copy(CRAB.grp.matrixWorld).invert(), bb = CRAB.box.clone().expandByScalar(-.03), v = new T.Vector3();
  const objs = []; for (const id in PCS) if (PCS[id].root && PCS[id].root.visible) objs.push([id, PCS[id].root]); for (const n in AF.pc) objs.push(['af_' + n, AF.pc[n].root]); objs.push(['winch', AF.wh], ['skid', FIX.skid]); objs.push(['trayL', FIX.trayL], ['trayR', FIX.trayR]); if (FIX.shv) FIX.shv.forEach((x, i) => objs.push(['sheave' + i, x.g])); if (FIX.snatch) objs.push(['snatch', FIX.snatch]); if (FIX.craneStand) objs.push(['craneStand', FIX.craneStand]); if (FIX.rack) FIX.rack.forEach((g, j) => objs.push(['rack' + j, g])); if (FIX.hbeam) objs.push(['hbeam', FIX.hbeam]); if (FIX.trolley) objs.push(['trolley', FIX.trolley]); if (FIX.jib) objs.push(['jib', FIX.jib]); if (FIX.tres) FIX.tres.forEach((g, j) => objs.push(['trestle' + j, g])); if (FIX.plank) objs.push(['plank', FIX.plank]); if (FIX.stops) FIX.stops.forEach((g, j) => objs.push(['stop' + j, g]));
  for (const [nm, o] of objs) { o.updateMatrixWorld(true); let hit = false; o.traverse(m => { if (hit || !m.isMesh) return; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, sz = b.getSize(new T.Vector3()), n = [sz.x, sz.y, sz.z].map(s => clamp(Math.ceil(s / .08), 1, 40));
    const M = tmpM().multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i <= n[0] && !hit; i++) for (let j = 0; j <= n[1] && !hit; j++) for (let k = 0; k <= n[2]; k++) { v.set(b.min.x + sz.x * i / n[0], b.min.y + sz.y * j / n[1], b.min.z + sz.z * k / n[2]).applyMatrix4(M); if (bb.containsPoint(v)) { hit = true; break; } } });
    if (hit) { V.thruBy = V.thruBy || {}; const kk = nm + ' s' + V.stepNo; if (!V.thruBy[kk]) V.thruBy[kk] = { n: 0, first: 'crab ' + bpOf(CRAB.grp) + ' yaw ' + ((CRAB.yaw - V.syaw) * 180 / PI).toFixed(0) + ' ' + V.say.slice(0, 70) }; V.thruBy[kk].n++; V.thru++; if (!V.thruFirst) V.thruFirst = nm + ' bb ' + JSON.stringify(boxCornersBp(new T.Box3().setFromObject(o), new T.Matrix4()).map(p => p.map(q => +q.toFixed(2)))) + ' pt ' + v.toArray().map(q => q.toFixed(2)) + ' step ' + V.stepNo + ' crab ' + bpOf(CRAB.grp) + ' ' + V.say.slice(0, 50); V.thruWhat = nm + ' (step ' + V.stepNo + ') crab ' + bpOf(CRAB.grp) + ' ' + V.say.slice(0, 50); } } }
/* the work area actually used: every robot's whole box (legs included) and every kit piece, in site (blueprint x, y) metres */
function boxCornersBp(box, M) { const out = []; for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) { const w = new T.Vector3(x, box.min.y, z).applyMatrix4(M), l = W3.site.worldToLocal(w); out.push([l.x, -l.z]); } return out; }
function trackExtent() { if ((V.extN = (V.extN || 0) + 1) % 6) return; const E = V.ext || (V.ext = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, low: { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 } }), add = (p, low) => { const e = low ? E.low : E; e.x0 = Math.min(e.x0, p[0]); e.x1 = Math.max(e.x1, p[0]); e.y0 = Math.min(e.y0, p[1]); e.y1 = Math.max(e.y1, p[1]); };
  W3.site.updateMatrixWorld(true); if (CRAB.full) { CRAB.grp.updateMatrixWorld(true); boxCornersBp(CRAB.full, CRAB.grp.matrixWorld).forEach(p => add(p)); } if (COL.box) { COL.grp.updateMatrixWorld(true); boxCornersBp(COL.box, COL.grp.matrixWorld).forEach(p => add(p)); }
  if (V.extN % 60 === 0) { const objs = []; for (const id in PCS) if (PCS[id].root.visible) objs.push(PCS[id].root); for (const n in AF.pc) objs.push(AF.pc[n].root); objs.push(FIX.skid, AF.wh, FIX.trayL, FIX.trayR, FIX.tub); for (const k in FIX.gs) objs.push(FIX.gs[k].g);
    for (const o of objs) { const bb = new T.Box3().setFromObject(o); if (bb.isEmpty()) continue; const low = bb.max.y - V.sbase < .25; boxCornersBp(bb, new T.Matrix4()).forEach(p => add(p, low)); } } }
/* the crab's body against the collector's box (both robots are solid) */
function colThruCheck() { if (!COL.box || !CRAB.box) return; CRAB.grp.updateMatrixWorld(true); COL.grp.updateMatrixWorld(true); const inv = new T.Matrix4().copy(CRAB.grp.matrixWorld).invert(), M = new T.Matrix4().multiplyMatrices(inv, COL.grp.matrixWorld), bb = CRAB.box.clone().expandByScalar(-.03), b = COL.box, v = new T.Vector3();
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) for (let k = 0; k <= 8; k++) { v.set(b.min.x + (b.max.x - b.min.x) * i / 6, b.min.y + (b.max.y - b.min.y) * j / 4, b.min.z + (b.max.z - b.min.z) * k / 8).applyMatrix4(M); if (bb.containsPoint(v)) { V.colThru++; if (!V.colFirst) V.colFirst = 'step ' + V.stepNo + ' pt ' + v.toArray().map(q => q.toFixed(2)) + ' yaw ' + (CRAB.yaw - V.syaw).toFixed(2) + ' cbox ' + JSON.stringify([bb.min.toArray(), bb.max.toArray()].map(r => r.map(q => +q.toFixed(2)))) + ' crab ' + bpOf(CRAB.grp) + ' col ' + bpOf(COL.grp) + V.say.slice(0, 40); V.colThruWhat = 'step ' + V.stepNo + ' crab ' + bpOf(CRAB.grp) + ' col ' + bpOf(COL.grp) + ': ' + V.say.slice(0, 50); return; } } }
function tick1(dt) {
  if (!V.settled && CRAB.ready) { DM.hand.copy(stowPt()); DM.handT.copy(DM.hand); DM.dirQ.copy(hangQ()); DM.dirQT.copy(DM.dirQ); DM.stow = true; V.settled = true; }
  V.t += dt; if (V.started) { runGen(Q, dt); crabStep(dt); colStep(dt); }
  if (CRAB.ready) { tickHand(dt); poseCrab(); poseShells(dt); } if (COL.ready) { poseCol(); poseCargo(); } poseFrames(); poseAF(); poseOutriggers(dt); posePanels(); panelHolders(); liftRules(); poseArm(); threadTick(); craneRules(); ropeTick(); if (V.started) trackExtent(); for (const k of TOOLS) if (TL[k] && TL[k].at === 'shell' && CRAB.ready) { TL[k].grp.position.copy(bayW(k)); TL[k].grp.quaternion.copy(hangQ()); } trackJumps();
  if (V.started && ((V.tk = (V.tk || 0) + 1) % 4 === 0)) { thruCheck(); colThruCheck(); panelThru(); }
  if (V.started && V.moveAt === null && (CRAB.walking || DM.hand.distanceTo(DM.handT) > 1e-3)) V.moveAt = performance.now();
}
function tick(dt) { const K = V.started && !V.finished ? (V.warp || 1.6) : 1, cap = K > 1 ? 1 / 60 : 1 / 30, n = Math.max(1, Math.ceil(dt * K / cap - 1e-6)); for (let i = 0; i < n; i++) tick1(dt * K / n); }

/* ------------------------------------------------ the camera (from the player's seat: a fixed-angle look along the work) ------------------------------------------------ */
function viewPts(view) {
  const P = [], add = (p, r) => { for (const dx of [-r, r]) for (const dz of [-r, r]) for (const y of [0, 1.3]) P.push(new T.Vector3(p.x + dx, (p.y || 0) + y, p.z + dz)); }, crab = new T.Vector3(CRAB.x, CRAB.y, CRAB.z);
  if (view === 'camp') { add(P2W([-1, 9.5, 0]), 3); return { A: P2W([-2.4, 8.4, .6]), P, dist: 17 }; }
  if (view === 'footings') { add(P2W([1, 1.45, 0]), 2.2); add(crab, .7); return { A: P2W([1, 1.2, .2]), P, dist: 11 }; }
  if (view === 'winchR') { add(P2W([2.4, 2.4, 0]), 2.6); return { A: P2W([2.6, 2.2, .8]), P, dist: 12 }; }
  if (view === 'frameR' || view === 'frameF') { add(P2W([1, 1.45, 0]), 3.2); return { A: P2W([1.2, 1.45, 1.2]), P, dist: 16 }; }
  add(P2W([1.2, 1.45, 0]), 4.5); return { A: P2W([1.2, 1.45, 1]), P, dist: 19 };
}
function aim(view, auto) {
  V.view = view; if (!V.ready || !CRAB.ready) return false; const g = root.__gift; if (!g || !g.focus) return false;
  try { const sp = viewPts(view), th = (V.syaw || 0) + PI / 2 + .75; if (g.own) g.own('store3 look'); g.focus(sp.A.x, sp.A.z, sp.dist, th, .95); if (!auto) { V.looks = (V.looks || 0) + 1; V.autoDone = true; } V.focusN = (V.focusN || 0) + 1; return true; } catch (e) { ERR('focus', e); return false; }
}

/* for the page test: the whole work area against every scene object that is not the page's own: least gap */
function clash() {
  const out = { n: 0, bad: [], minGap: 1e9, distBin: V.distBin }; if (!V.ready) return out;
  const R = AREAP(); for (const b of sceneBoxes(SCENE, ownOrCrew)) { out.n++; const gap = rectGap(V.siteXZ.x, V.siteXZ.z, V.syaw, R, b); out.minGap = Math.min(out.minGap, gap); if (gap < GAP) out.bad.push(b[4] + ' (' + gap.toFixed(2) + ' m)'); }
  { W3.bench.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(W3.bench); out.benchGap = rectGap(V.siteXZ.x, V.siteXZ.z, V.syaw, R, [bb.min.x, bb.min.z, bb.max.x, bb.max.z]); if (out.benchGap < GAP) out.bad.push('the workbench'); }
  return out;
}

/* ------------------------------------------------ the panel and the music (the bench / bin pages' player) ------------------------------------------------ */
const UI = { p: null, say: null, count: null, go: null, look: null, text: '', countText: '', ready: false };
function buildUi() {
  const st = document.createElement('style'); st.textContent =
    '#bench{display:none!important}' +
    '#sb-panel{position:fixed;left:10px;right:10px;bottom:74px;z-index:12;margin:0 auto;max-width:600px;padding:10px 14px 12px;border-radius:14px;background:rgba(244,238,222,.96);color:#2b2620;font:700 17px/1.3 Georgia,serif;box-shadow:0 2px 10px rgba(0,0,0,.3);touch-action:manipulation}' +
    '#sb-say{min-height:22px}#sb-say.bad{color:#9a2d16}#sb-count{font-weight:700;font-size:15px;margin-top:3px;color:#2b2620}' +
    '#sb-row{display:flex;gap:10px;margin-top:9px}#sb-row button{flex:1;min-height:50px;border-radius:25px;border:2px solid #2b2620;font:700 17px Georgia,serif;background:#f4eede;color:#2b2620;padding:0 12px;cursor:pointer;touch-action:manipulation}' +
    '#sb-row #sb-go{background:#2f7d3a;border-color:#1f5a28;color:#fff;flex:1.7}#sb-row button:active{transform:scale(.97)}';
  document.documentElement.appendChild(st);
  const p = document.createElement('div'); p.id = 'sb-panel'; p.innerHTML = '<div id="sb-say"></div><div id="sb-count"></div><div id="sb-row"><button id="sb-go" type="button">Build the stone store (part 2)</button><button id="sb-look" type="button">Look at the work</button></div>'; document.body.appendChild(p);
  let song = null; const SONGS = [['county_file', 'County file'], ['cheeky_plucker', 'Cheeky plucker'], ['crossing_over', 'Crossing over'], ['my_song_3', 'My Song 3'], ['smokers_delight', 'Smokers delight'], ['trapdoor_techno', 'Trapdoor techno'], ['a_bent_ugly', 'A bent ugly']];
  let track = 0, btn = null, vol = 0; const label = () => { if (btn) btn.textContent = (song.muted ? 'Music off' : 'Music on') + ' · ' + SONGS[track][1]; };
  const music = () => { if (song) return; try { song = new Audio(); song.volume = 0; const playIt = () => { song.src = 'music/' + SONGS[track][0] + '.m4a'; const pr = song.play(); if (pr && pr.catch) pr.catch(() => {}); label(); };
    song.addEventListener('ended', () => { track = (track + 1) % SONGS.length; playIt(); }); playIt(); const up = setInterval(() => { vol = Math.min(.45, vol + .03); song.volume = vol; if (vol >= .45) clearInterval(up); }, 200);
    btn = document.createElement('button'); btn.id = 'sb-mute'; btn.type = 'button'; btn.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:60;font:600 14px system-ui;padding:8px 12px;border-radius:10px;border:1px solid #2b2620;background:rgba(244,238,222,.94);color:#2b2620';
    btn.addEventListener('click', () => { song.muted = !song.muted; label(); }); document.body.appendChild(btn); label(); } catch (e) { } };
  const card = document.createElement('div'); card.id = 'sb-card'; card.style.cssText = 'position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.25)'; card.innerHTML = '<div style="background:rgba(244,238,222,.97);color:#2b2620;font:700 26px/1.3 Georgia,serif;padding:26px 30px;border-radius:16px;max-width:80%;text-align:center;box-shadow:0 2px 12px rgba(0,0,0,.35)">The stone store is built.<div style="font-size:15px;margin-top:10px;font-weight:600">tap to close</div></div>'; card.addEventListener('click', () => { card.style.display = 'none'; }); document.body.appendChild(card); UI.card = card;
  Object.assign(UI, { p, say: p.querySelector('#sb-say'), count: p.querySelector('#sb-count'), go: p.querySelector('#sb-go'), look: p.querySelector('#sb-look'), ready: true, music: () => !!song });
  const stop = e => { e.stopPropagation(); }; for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click']) p.addEventListener(ev, stop);
  UI.go.addEventListener('click', () => { music(); tap(); }); UI.look.addEventListener('click', () => aim(V.view));
}
const NPCS = () => Object.keys(PCS).length, NP3 = () => Object.keys(PCS).filter(id => PCS[id].p3).length, DONE3 = () => [...done].filter(id => PCS[id].p3).length;
const kitLine = () => 'Ropes threaded ' + (V.ropesThreaded || []).length + ' (+ winch line, 4 frame guys, A-frame guy from part 1). Kit: arm ' + (CR.fitted ? 'crane 2.6 m' : 'old 2.0 m') + ', outriggers ' + (CR.out >= 1 ? 'down' : CR.out <= 0 ? 'up' : 'moving') + ', frame guys ' + (V.guys || 0) + '/4, sheave clamps 2, jib ' + (FIX.jibOn ? 'on the A-frame' : 'kit') + ', side plank ' + (FIX.plankOn ? 'clamped' : 'kit') + ', 2 trestles, 2 stop blocks, 2 straps, sling, panels brought ' + (V.trips || 0) + '/4.';
const countLine = () => { if (!BP) return ''; return 'Pieces ' + DONE3() + ' of ' + NP3() + ' in place (part 2; the roof = 4 panels); part 1: ' + done1.size + ' standing. ' + kitLine(); };
function tap() { V.taps++; if (!V.ready || V.started || !CRAB.ready || !COL.ready || V.failed) return false; V.started = true; V.tapAt = performance.now(); Q.gen = script(); V.say = 'Step 1 of ' + NSTEP + ': ' + STEPS[0].say; return true; }

/* ------------------------------------------------ set-up and the page's frame ------------------------------------------------ */
function init() { T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); DM.hand = new T.Vector3(); DM.handT = new T.Vector3(); DM.dirQ = new T.Quaternion(); DM.dirQT = new T.Quaternion(); }
function setup(sim, scene) {
  V.sim = sim; const b = chooseBench(sim, scene); if (!b) { V.failed = 'no ground for the workbench'; return; }
  const g = W3.grp = group('store3_world', null); W3.bench = group('store3_benchgrp', g); W3.bench.position.set(b.ox, Math.max(b.fh, H(b.ox, b.oz)), b.oz); W3.bench.rotation.y = b.yaw; buildBench(W3.bench);
  { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); V.benchC = { x: b.ox + .9 * c - .225 * s, z: b.oz - .9 * s - .225 * c }; }
  SCENE.add(g); g.updateMatrixWorld(true);
  /* where the stone bin goes (store_build.js's rule): then the store's work area on the nearest clear ground to it */
  const bin = searchSite(sim, scene, V.benchC, BINAREA, 3, 30, .5).best; V.binXZ = bin ? { x: bin.x, z: bin.z } : V.benchC;
  /* the reserved plot from the island plan (g-plan-1, plan/island_plan.js): the work area's centre on the plot's centre, its x along the plot's length; the search is only the fallback */
  let s = null; const PL = root.LI_PLAN && root.LI_PLAN.plot('stone store');
  if (PL) { const mx = (CORE.x0 + CORE.x1) / 2, mz = -(CORE.y0 + CORE.y1) / 2, c = Math.cos(PL.heading), sn = Math.sin(PL.heading);
    s = { x: PL.x - (mx * c + mz * sn), z: PL.z - (-mx * sn + mz * c), yaw: PL.heading, r: 0, plot: PL };
    V.plotFit = { w: PL.w, d: PL.d, areaW: AREA.x1 - AREA.x0, areaD: AREA.y1 - AREA.y0, fits: AREA.x1 - AREA.x0 <= PL.w && AREA.y1 - AREA.y0 <= PL.d }; V.siteInfo = { tried: 0, why: { plot: 1 } }; }
  if (!s) { const pick = searchSite(sim, scene, V.binXZ, AREAP(), 0, 80, 1, 1); V.siteInfo = pick.info; s = pick.best; }
  if (!s) { V.failed = 'no open ground for the stone store near the bin site'; return; }
  V.siteXZ = { x: s.x, z: s.z }; V.syaw = s.yaw; V.distBin = hyp(s.x - V.binXZ.x, s.z - V.binXZ.z);
  W3.site = group('store3_site', g); W3.site.position.set(s.x, 0, s.z); W3.site.rotation.y = s.yaw; W3.site.updateMatrixWorld(true);
  let hi = -1e9; for (let x = -.5; x <= 2.5; x += .25) for (let y = -.5; y <= 3.4; y += .25) { const w = S2W(x, 0, -y); hi = Math.max(hi, H(w.x, w.z)); } V.sbase = hi + .01;
  for (const f in FRAMES) { const Fr = FRAMES[f]; Fr.tg = group('store3_frame' + f, W3.grp); Fr.tg.position.copy(P2W([0, Fr.P[0], Fr.P[1]])); Fr.ang = Fr.flat; Fr.sling = 'off'; Fr.held = null; }
  buildSite(); buildPieces(); startState(); layOut3(); buildTools(); V.dockApp = [3.0, 1.45];
  V.crabHome = S(LANE.R, 1.0, FACE.nx); loadCrab(); loadCollector();
  V.say = 'Part 1 stands (footings, both frames guyed, the A-frame at the front). Part 2: the crane arm, side beams, rails, braces, inspection, the roof panel by panel, the shelf. ' + NSTEP + ' steps, ' + NP3() + ' pieces.';
  buildUi(); root.LI_STORE3.on = true; V.ready = true;
}
function hideCrewCrab(rt, sim) { try { sim.robots.forEach((r, i) => { if (r.kind !== 'crab') return; const n = rt.node(i); if (n && n.visible) { n.visible = false; V.hid++; } }); } catch (e) { ERR('hide', e); } }
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) init(); SCENE = scene || SCENE; V.frames++;
    if (root.LI_DEVSTART) root.LI_DEVSTART.mendCrew(sim);
    if (!BP) { if (!root.LI_STORE2_BP_TEXT || !root.LI_BENCH_BP_TEXT || !root.LI_FRAME_BP_TEXT) { V.failed = 'the blueprints did not load'; return; } readBlueprints(); }
    if (!V.crewNodes) { V.crewNodes = new Set(); try { sim.robots.forEach((r, i) => { const n = rt.node(i); if (n) V.crewNodes.add(n); }); } catch (e) { ERR('nodes', e); } }
    if (!V.ready) { if (V.failed || !SCENE) return; { let nm = 0; SCENE.traverse(o => { if (o.isMesh) nm++; }); if (nm !== V.nMesh) { V.nMesh = nm; V.stillN = 0; } else V.stillN = (V.stillN || 0) + 1; if (V.stillN < 8) return; }
      try { setup(sim, SCENE); } catch (e) { V.failed = 'set-up: ' + (e && e.message); ERR('setup', e); } if (!V.ready) return; }
    if (W3.grp && SCENE) { let o = W3.grp; while (o.parent) o = o.parent; if (o !== SCENE) { SCENE.add(W3.grp); V.rebuilds++; } }
    hideCrewCrab(rt, sim);
    if (dt > 0) tick(Math.min(.1, dt) * RATE); else tick(0);
    uiFrame();
    if (!V.autoDone && !V.started && CRAB.ready && V.frames > 20) { const now = performance.now(); V.lookT = V.lookT || now; if (now - V.lookT > 900) { V.lookT = now; if (aim('site', true)) { V.autoLook = (V.autoLook || 0) + 1; if (V.autoLook >= 5) V.autoDone = true; } } }
  } catch (e) { ERR('frame', e); }
}
function uiFrame() {
  if (!UI.ready) return; let card = false; try { card = !!(root.__gift && root.__gift.card && root.__gift.card()); } catch (e) { card = false; } UI.p.style.display = card ? 'none' : '';
  const say = V.failed ? 'No store yet: ' + V.failed + '.' : V.say; if (say !== UI.text) { UI.text = say; UI.say.textContent = say; UI.say.className = V.failed ? 'bad' : ''; }
  const c = countLine(); if (c !== UI.countText) { UI.countText = c; UI.count.textContent = c; } UI.go.style.display = V.started || V.failed ? 'none' : ''; UI.go.disabled = !CRAB.ready || !COL.ready;
}
window.addEventListener('pointerdown', e => { if (e.target && e.target.tagName === 'CANVAS') V.autoDone = true; }, true);
{ const prev = root.LI_ROAD && root.LI_ROAD.frame ? root.LI_ROAD : null; root.LI_ROAD = Object.assign({}, prev || { on: false }, { frame: (dt, scene, camera3, cam) => { if (prev) prev.frame(dt, scene, camera3, cam); frame(dt, scene, camera3, cam); }, store3Shim: true }); }

/* ------------------------------------------------ for the page test and the pictures ------------------------------------------------ */
function pieceReport(id) { const P = PCS[id], o = { id, state: P.state, centre: null, want: P.c, inScene: false, visible: !!(P.root && P.root.visible) }; if (!P.root) return o; for (let p = P.root; p; p = p.parent) if (p === SCENE) o.inScene = true;
  P.root.updateMatrixWorld(true); const c = P.root.getWorldPosition(new T.Vector3()), l = W3.site.worldToLocal(c.clone()); o.centre = [l.x, -l.z, l.y - V.sbase];
  /* plumb: a post's long axis against the vertical */ if (/^post/.test(id)) { const ax = new T.Vector3(1, 0, 0).applyQuaternion(P.root.getWorldQuaternion(new T.Quaternion()).multiply(axesQ())); o.tiltDeg = Math.acos(Math.min(1, Math.abs(ax.y))) * 180 / PI; }
  return o; }
function drawnInstalled() { return Object.keys(PCS).filter(id => PCS[id].state === 'installed' && PCS[id].root && PCS[id].root.visible); }
root.__store3 = { clash, ready: () => V.ready && COL.ready, failed: () => V.failed, errs: () => V.errs.slice(), say: () => V.say, countLine, uiText: () => ({ say: UI.text, count: UI.countText }), stepNo: () => V.stepNo, doneSteps: () => V.doneSteps, nSteps: () => NSTEP,
  finished: () => V.finished, started: () => V.started, tap, aim, view: () => V.view, installed, refusal: () => V.refusal || null, log: () => V.log.slice(), drawnInstalled, nPieces: NPCS,
  drawn: () => { const o = {}; for (const id in PCS) o[id] = pieceReport(id); return o; }, states: () => { const o = {}; for (const id in PCS) o[id] = PCS[id].state; return o; },
  crane: () => ({ fitted: CR.fitted, out: CR.out, fullReach: V.fullReach, outOps: V.outOps || 0, outChecks: V.outChecks || 0, outWalkBad: V.outWalkBad || 0, outWalkWhat: V.outWalkWhat || '', highTicks: V.highTicks || 0, highActs: V.highActs || 0, outHighBad: V.outHighBad || 0, outHighWhat: V.outHighWhat || '', parkBad: V.parkBad || 0, parkWhat: V.parkWhat || '', parkFirst: V.parkFirst || '', thruBy: V.thruBy || {}, loadBad: V.loadBad || 0, loadWhat: V.loadWhat || '', loadChecks: V.loadChecks || 0, loadMax: V.loadMax || null, hiMax: V.hiMax || 0, oldArmOff: !!V.oldArmOff }),
  dbg: () => ({ crabBox: CRAB.box && [CRAB.box.min.toArray(), CRAB.box.max.toArray()], colBox: COL.box && [COL.box.min.toArray(), COL.box.max.toArray()], syaw: V.syaw, head: afBp(AF.at, AF.ang).head, at: AF.at, ang: AF.ang, railF: PCS.railF.c.concat([PCS.railF.T, PCS.railF.W]), railR: PCS.railR.c.concat([PCS.railR.T]), headerF: PCS.headerF.c.concat([PCS.headerF.T]), fin: panelEnds(0, 0), area: AREA }),
  part3: () => ({ plumb: V.plumb.slice(), guysOff: V.guysOff.slice(), guys: V.guys, braces: braceCount(), roof: roofCheck(), plankFixed: !!FIX.plankOn, afAt: AF.at, phase: V.panelPhase || null, trips: V.trips || 0, sheaves: V.sheaves || 0, nudged: V.nudged || 0, n3: NP3(), done3: DONE3(), done1: done1.size, panels: PAN.map(id => ({ id, kg: PCS[id].mass, chocked: PCS[id].chocked || null, state: PCS[id].state })) }), card: () => !!(UI.card && UI.card.style.display === 'flex'),
  rules: () => ({ brakeBad: V.brakeBad, brakeChecks: V.brakeChecks, brakeWhat: V.brakeWhat || '', slingBad: V.slingBad, slingChecks: V.slingChecks, slingWhat: V.slingWhat || '', thru: V.thru, thruWhat: V.thruWhat, thruChecks: V.thruChecks, trials: V.trials.slice(), readings: V.readings.slice(), dirt: Object.assign({}, V.dirt), guys: V.guys || 0, docked: V.docked || null }),
  frames: () => { const o = {}; for (const f in FRAMES) o[f] = { ang: FRAMES[f].ang, sling: FRAMES[f].sling, held: FRAMES[f].held }; return o; }, winch: () => { const w = Object.assign({ aframe: AF.state, at: AF.at }, AF.W); return { R: w, F: w }; },
  extent: () => V.ext, extra: () => ({ clamps: (V.clamps || []).slice(), holdBad: V.holdBad || 0, holdBadBy: Object.assign({}, V.holdBadBy || {}), holdWhat: V.holdWhat || '', holdChecks: V.holdChecks || 0, holdMoves: Object.assign({}, V.holdMoves || {}), holdSeen: Object.assign({}, V.holdSeen || {}), railBad: V.railBad || 0, railWhat: V.railWhat || '', railChecks: V.railChecks || 0, panelSnap: V.panelSnap || 0, panelOff: V.panelOff || 0, trolleyMoves: V.trolleyMoves || 0, tipBad: V.tipBad || 0, tipChecks: V.tipChecks || 0, tipWhat: V.tipWhat || '', panThru: V.panThru || 0, panThruChecks: V.panThruChecks || 0, panThruWhat: V.panThruWhat || '', kit: JSON.parse(JSON.stringify(KIT)), strapsOn: V.strapsOn || 0, ropeHits: V.ropeHits || 0, ropeChecks: V.ropeChecks || 0, ropeWorst: V.ropeWorst || 0, ropeWhat: V.ropeWhat || '', ropeWraps: Object.assign({}, V.ropeWraps || {}), dockAims: (V.dockAims || []).slice(), thruFirst: V.thruFirst, colFirst: V.colFirst, reachFirst: V.reachFirst, trayTrips: V.trayTrips || 0, rbs: V.rbs, rfs: V.rfs, skidDbg: V.skidDbg, reachMax: V.reachMax, reachBad: V.reachBad, reachWhat: V.reachWhat, momMax: V.momMax, heavyGrip: V.heavyGrip.slice(), holdBack: V.holdBack.slice(), drags: V.drags.slice(), afMoves: V.afMoves.slice(), afCarried: !!V.afCarried, afAt: AF.at, afState: AF.state, blocksDelivered: V.blocksDelivered, screwsDriven: V.screwsDriven, screwsPulled: V.screwsPulled, backGuy: !!AF.backOn, colThru: V.colThru, colThruWhat: V.colThruWhat, ext: V.ext, skidAt: FIX.skidAt }),
  collector: () => ({ x: COL.x, z: COL.z, ready: COL.ready, cargo: COL.cargo.size, box: COL.box && [COL.box.min.toArray(), COL.box.max.toArray()], at: bpOf(COL.grp), skidBB: boxCornersBp(new T.Box3().setFromObject(FIX.skid), new T.Matrix4()).map(p => p.map(v => +v.toFixed(2))), colYaw: COL.yaw - V.syaw, corners: COL.box && (COL.grp.updateMatrixWorld(true), boxCornersBp(COL.box, COL.grp.matrixWorld).map(p => p.map(v => +v.toFixed(2)))) }),
  kit: () => ({ gs: Object.fromEntries(Object.entries(FIX.gs || {}).map(([k, g]) => [k, g.state])) }),
  crab: () => ({ x: CRAB.x, z: CRAB.z, ready: CRAB.ready, rd: CRAB.rd, box: CRAB.box ? [CRAB.box.min.toArray(), CRAB.box.max.toArray()] : null, inScene: (() => { for (let p = CRAB.grp; p; p = p.parent) if (p === SCENE) return true; return false; })(), hidden: V.hid }),
  site: () => ({ plotFit: V.plotFit || null, xz: V.siteXZ, yaw: V.syaw, base: V.sbase, bin: V.binXZ, distBin: V.distBin, info: V.siteInfo && { tried: V.siteInfo.tried, why: V.siteInfo.why } }), jump: () => ({ max: V.jump, what: V.jumpWhat, at: V.jumpAt }), resetJump: () => { V.jump = 0; V.jumpWhat = ''; },
  tapInfo: () => ({ taps: V.taps, tapAt: V.tapAt, moveAt: V.moveAt, firstMoveMs: V.tapAt && V.moveAt ? V.moveAt - V.tapAt : null }), simT: () => V.t, rebuilds: () => V.rebuilds, music: () => !!(UI.music && UI.music()),
  step: (dt, n) => { for (let i = 0; i < n; i++) tick(dt); return V.stepNo; } };
root.LI_STORE3.frame = frame;
})(typeof window !== 'undefined' ? window : globalThis);
