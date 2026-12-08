/* THE WORKBENCH BUILT FROM BARE GROUND, page layer (The Gift, ?game=gift&level=1&bench=1). Owner, 6 December: "no magic, only physical actions; every piece is accounted for".
   Owner, 7 December: "What about the foundations? How do those original bits get there?" and "Shouldn't the set of tools be under the bug's shell? They collect them from the workbench at camp."
   Plans: atlas/blueprints/A0_Workbench_Frame.json (the frame and its four buried feet, 54 pieces, 23 steps) then atlas/blueprints/A_Workbench_Three_Boards.json (the top, 15 pieces, 12 steps).
   Rules: frame/frame_model.js and bench/bench_model.js (written and graded elsewhere; NOT changed here). Loaded only with &bench=1 (one loader line in islands_look.html).
   WHAT THIS FILE IS: the page half. It DRIVES both models (create, step in order, installed, staged, offcuts, audit, done) and DRAWS what they say and the blueprints measure.
     Each model runs UNCHANGED in its own hidden same-origin frame whose require('fs') hands it its blueprint text (bench/bench_blueprint.js, frame/frame_blueprint.js, made byte for byte).
     The blueprints' axes (x right, y rearward, z up) are turned into the page's (x right, y up, z toward the viewer) in one place: bp() and bpQ().
     A model piece is drawn as installed only when installed() says so; it is made (cut) during the step that stages it; the model is asked at the moment the hands have finished.
   WHAT THE PLAYER SEES, in order (35 steps: the frame's 23, then the top's 12):
     at the camp's old workbench: the crab, its small tools lying on the bench (probe, grip, driver, scoop, tamper, two clip-on ledges), the camp saw beside it, the stock pile, the collector parked by
       the saw with a screw block, a gravel tub and the post jig in its pannier. Bare level ground at the bench site (a sanded pad), 17 m away.
     1 each tool goes under the crab's shell: the shell half lifts on its front hinge, the hand puts the tool in its bay, the shell shuts. 2 at the camp saw the stock is cut (posts, rails, braces,
       steel crossbars); each cut piece goes onto the collector's bed; the crossbars are laid on the posts' feet and screwed (the driver from under the shell). 3 crab and collector drive to the site.
     4 the probe marks the four leg centres. 5/8/11/14 the scoop digs a 400 x 280 x 400 mm pocket (sand to a heap beside it), a scoop of gravel from the tub, the tamper beds it.
       6/9/12/15 the jig is set over the pocket, the keyed post is taken from the bed, stood upright in the hand and lowered into the jig. 7/10/13/16 sand from the heap goes back in four lifts,
       each pressed down; the probe checks the head. 17..22 for each rail and brace: two ledges from the shell are clipped to the legs, the member is laid on them, the driver (screws loaded
       from the block into its magazine) drives four screws, the ledges go back under the shell. 23 the probe reads each leg head; the four readings go to the frame model (head_z_m).
     24..35 the top (blueprint A): the heads are probed again, crab and collector go back to camp, the top's stock is cut there, they come back, the battens and boards go on with two screws each.
   HONEST (what is simplified):
     Dirt: a hole is drawn as a rectangle on the pad that darkens as it deepens and pales as it fills; a heap is a box whose volume is the sand taken out (the blueprint's pocket, bed and fill
       volumes, loose bulking not drawn). Buried pieces are drawn in place under the pad (not seen). The scoop's back presses each lift (the tamper is used on the gravel).
     The jig is one frame with two collars; it does not open. The ledges clip on without a drawn clamp. The rip of the brace board is one long saw pass. The steel bar is cut on the same saw.
     The driver's magazine holds the 24 frame screws as a strip; the 8 crossbar screws and the top's 10 come one at a time from the block. A held piece is rigid in the jaws: turning it (a post
       upright, a rail on edge) turns the wrist with it. The crab and the collector drive in straight lines between camp and site.
     Repeated work is hurried (V.warp: the hands, saw and wheels run several times as fast, in steps of at most 1/60 s), as the sawing was: the second to fourth legs, the second to sixth members.
   DEVELOPER MODE (&bench=1): a fresh day, the crew working, the player's saved game is never read or written (gift_day.js PREVIEW_FRESH, dev_start.js). &benchrate=N runs it N times faster. */
(function (root) {
'use strict';
root.LI_BENCH = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('bench') !== '1' || Q0.get('road') || Q0.get('garden')) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const RATE = clamp(Number(Q0.get('benchrate') || 2.2), .25, 60), rad = d => d * PI / 180;
const CRAB_HASH = 'bb1ec8a239', NF = 23;
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
let T = null, MAT = null, SCENE = null, M = null, BP = null, ST = null, MF = null, FBP = null, FST = null;
const V = { errs: [], notes: [], ready: false, failed: null, t: 0, started: false, tapAt: null, moveAt: null, stepNo: 0, say: '', done: false, cam3: null, camArg: null, frames: 0, jump: 0, jumpWhat: '', reachErr: 0, taps: 0, rebuilds: 0, refusal: null, log: [], view: 'all', hid: 0, ticks: 0, warp: 1, readings: {} };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };

/* ---------------------------------------------------------------- the two models, each run unchanged in a hidden frame ---------------------------------------------------------------- */
const IFR = {};
function loadModel(key, src, textVar, dir) {
  if (IFR[key]) return; const f = IFR[key] = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.setAttribute('tabindex', '-1'); f.style.cssText = 'position:fixed;left:-9px;top:-9px;width:1px;height:1px;border:0;visibility:hidden;pointer-events:none';
  f.srcdoc = '<!doctype html><script>window.module={exports:{}};window.__dirname="' + dir + '";window.require=function(n){if(n==="fs")return{readFileSync:function(){return parent.' + textVar + ';}};return{join:function(){return Array.prototype.join.call(arguments,"/");}};};<\/script><script src="' + src + '"><\/script>';
  document.body.appendChild(f);
}
function pollModels() {
  try {
    if (!M) { const w = IFR.a && IFR.a.contentWindow, m = w && w.module && w.module.exports; if (m && m.create && m.step && m.blueprint) { M = m; BP = M.blueprint(); ST = M.create(); } }
    if (!MF) { const w = IFR.f && IFR.f.contentWindow, m = w && w.module && w.module.exports; if (m && m.create && m.step && m.audit) { MF = m; FBP = JSON.parse(root.LI_FRAME_BP_TEXT); FST = MF.create(); } }
  } catch (e) { ERR('model', e); V.failed = 'the rules did not load'; }
  return !!(M && MF);
}

/* ---------------------------------------------------------------- the blueprints, in the page's axes ---------------------------------------------------------------- */
const bp = c => ({ x: c[0], y: c[2], z: -c[1] });   /* blueprint (x right, y rearward, z up) -> page (x right, y up, z toward the viewer = the front of the bench) */
let CM = null, CMI = null;
/* a blueprint orientation (roll, pitch, yaw in degrees, Rz Ry Rx) as a page quaternion: C R C^-1, C the change of axes */
function bpQ(rpy) { if (!CM) { CM = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0)); CMI = CM.clone().invert(); }
  const R = new T.Matrix4().makeRotationFromEuler(new T.Euler(rad(rpy[0]), rad(rpy[1]), rad(rpy[2]), 'ZYX')), m = CM.clone().multiply(R).multiply(CMI); return new T.Quaternion().setFromRotationMatrix(m); }
const PCS = {};   /* every piece of both blueprints by id: L, W, T, centre, rpy, kind, which plan */
function readBlueprints() {
  for (const p of BP.pieces) PCS[p.id] = { id: p.id, plan: 'A', kind: p.kind, L: p.LWT_m[0], W: p.LWT_m[1], T: p.LWT_m[2], c: p.centre_m.slice(), rpy: p.roll_pitch_yaw_deg.slice(), screw: p.kind === 'wood screw' };
  for (const p of FBP.pieces) PCS[p.id] = { id: p.id, plan: 'A0', kind: p.kind, L: p.LWT_m[0], W: p.LWT_m[1], T: p.LWT_m[2], c: p.centre_m.slice(), rpy: p.roll_pitch_yaw_deg.slice(), screw: p.kind === 'wood screw', gen: true };
  V.heads = ['F1', 'F2', 'F3', 'F4'].map(id => ({ x: PCS[id].c[0], y: PCS[id].c[1] }));
  V.headZ = PCS.batL.c[2] - PCS.batL.T / 2; V.topZ = PCS.board1.c[2] + PCS.board1.T / 2;
  V.rows = BP.cutting; V.frows = FBP.cutting; V.nSteps = NF + BP.steps.length;
  V.timber = BP.pieces.filter(p => p.kind !== 'wood screw').map(p => p.id); V.screws = BP.pieces.filter(p => p.kind === 'wood screw').map(p => p.id);
  V.screwsOf = {}; for (const j of BP.joints) { const host = (j.pieces || []).find(id => PCS[id] && !PCS[id].screw && PCS[id].plan === 'A'); if (host && j.fixing) (V.screwsOf[host] = V.screwsOf[host] || []).push(j.fixing); }
  V.fscrewsOf = {}; for (const j of FBP.joints) { if (!j.fixing) continue; const host = j.pieces[0]; (V.fscrewsOf[host] = V.fscrewsOf[host] || []).push(j.fixing); }
  V.legIds = FBP.handoff.existing_anchor_ids; V.legName = { existing_Lfront: 'Lfront', existing_Lrear: 'Lrear', existing_Rfront: 'Rfront', existing_Rrear: 'Rrear' };
  V.fscrews = FBP.pieces.filter(p => p.kind === 'wood screw').map(p => p.id);
  const pk = PCS.bed_Lfront, fl = PCS.fill_Lfront; V.vol = { pocket: pk.L * pk.W * .4, bed: pk.L * pk.W * pk.T, fill: fl.L * fl.W * fl.T, depth: .4, bedT: pk.T, fillT: fl.T, A: pk.L * pk.W };
  V.legs = V.legIds.map((id, i) => { const p = PCS[id], c = bp(p.c), n = V.legName[id]; return { i, id, n, x: c.x, z: c.z, bed: 'bed_' + n, key: 'key_' + n, fill: 'fill_' + n, screws: V.fscrewsOf['key_' + n] }; });
}

/* ---------------------------------------------------------------- paints and the part builder (flat-shaded, one colour per face) ---------------------------------------------------------------- */
const PAL = { iron: 0x3d4144, steel: 0x8f979a, steelD: 0x5c6366, yellow: 0xd9a520, red: 0xb5442e, blue: 0x3f6f9f, green: 0x3f9a4f, cream: 0xd8cfae, rust: 0x8a5230, leg: 0x7b5a3a, legTop: 0xc9a56c, rail: 0x94744c, wood: 0x9a7b55, wood2: 0xb39468, plate: 0x6a6f72,
  scaffold: 0xbfa476, scaffold2: 0xa98c5f, stripe: 0x7d6a4a, pine: 0xe3c791, pine2: 0xd5b67a, fresh: 0xf3e2b8, endOld: 0x8c7650, dark: 0x1d1814, mark: 0x39b04a, block: 0x6e6a60, canvas: 0xd9cfb0, blade: 0xb7c0c4,
  sand: 0xcbb27e, sand2: 0xbfa36d, gravel: 0x8b8a84, gravel2: 0x6f6e69, orange: 0xd9772a, purple: 0x7a4f9a, bar: 0x9aa3a8, bar2: 0x7d868b };
function Acc() { this.p = []; this.c = []; }
Acc.prototype.add = function (geo, m, col) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); const pos = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), cen = new T.Vector3(), k = new T.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const key = typeof col === 'function' ? col(cen, n) : col, q = hash3(Math.round(cen.x * 61), Math.round(cen.y * 61) + Math.round(n.y * 3) * 7, Math.round(cen.z * 61));
    k.setHex(PAL[key] === undefined ? 0xff00ff : PAL[key]).convertSRGBToLinear(); const j = .92 + .16 * q + (n.y > .5 ? .05 : n.y < -.5 ? -.14 : 0);
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r * j, k.g * j, k.b * j); }
  }
  g.dispose(); if (g !== geo) geo.dispose(); return this;
};
Acc.prototype.box = function (w, h, d, x, y, z, col, rx, ry, rz) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)); m.setPosition(x, y, z); return this.add(new T.BoxGeometry(w, h, d), m, col); };
Acc.prototype.cyl = function (r0, r1, h, seg, x, y, z, col, axis) { const m = new T.Matrix4(); if (axis === 'x') m.makeRotationZ(PI / 2); else if (axis === 'z') m.makeRotationX(PI / 2); m.setPosition(x, y, z); return this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, false), m, col); };
Acc.prototype.geometry = function () { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); G.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); G.computeVertexNormals(); return G; };
Acc.prototype.mesh = function (name) { const me = new T.Mesh(this.geometry(), MAT); me.name = name; me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; return me; };
const part = (name, f) => { const a = new Acc(); f(a); return a.mesh(name); };
const group = (name, parent) => { const g = new T.Group(); g.name = name; if (parent) parent.add(g); return g; };
/* a piece's box in its blueprint axes: length along x, width along y, thickness along z; a faint grain, pale where it was cut */
function woodGeo(L, W, Tk, kind, freshL, freshR) {
  const sg = Math.max(1, Math.round(L / .12)), g = new T.BoxGeometry(L, W, Tk, sg, 1, 1).toNonIndexed(), pos = g.attributes.position, col = new Float32Array(pos.count * 3), k = new T.Color(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), cen = new T.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    let key; const q = hash3(Math.round(cen.x * 8), Math.round(cen.y * 40), Math.round(cen.z * 40));
    if (kind === 'steel') key = Math.abs(n.x) > .9 && ((n.x > 0 ? freshR : freshL)) ? 'blade' : q < .5 ? 'bar' : 'bar2';
    else if (kind === 'gravel') key = q < .5 ? 'gravel' : 'gravel2';
    else if (kind === 'sand') key = q < .5 ? 'sand' : 'sand2';
    else if (Math.abs(n.x) > .9) key = (n.x > 0 ? freshR : freshL) ? 'fresh' : 'endOld';
    else key = kind === 'pine' ? (q < .5 ? 'pine' : 'pine2') : (Math.abs(n.z) > .9 && q < .22 ? 'stripe' : q < .55 ? 'scaffold' : 'scaffold2');
    k.setHex(PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(cen.x * 13), Math.round(cen.y * 77), Math.round(cen.z * 77)) + (n.z > .5 ? .05 : n.z < -.5 ? -.12 : 0);
    for (let v = 0; v < 3; v++) { col[(i + v) * 3] = k.r * j; col[(i + v) * 3 + 1] = k.g * j; col[(i + v) * 3 + 2] = k.b * j; }
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/* a screw standing along y: shaft, thread rings, head and point, all inside its blueprint length */
function screwGeo(L, d) {
  const a = new Acc(), hh = Math.min(.006, L * .12), r = d / 2, sl = L - hh;
  a.cyl(r, r, sl - .004, 8, 0, L / 2 - hh - (sl - .004) / 2, 0, 'steel'); a.cyl(r * 1.5, r * 1.5, hh, 8, 0, L / 2 - hh / 2, 0, 'steelD'); a.cyl(r, .0006, .004, 8, 0, -L / 2 + .002, 0, 'steel');
  for (let i = 1; i < 7; i++) a.cyl(r * 1.2, r * 1.2, .0022, 8, 0, L / 2 - hh - i * (sl - .01) / 7, 0, 'steelD');
  return a.geometry();
}
/* a piece in the page: a group at its centre; the box inside is turned so the blueprint's axes (x, y, z) lie as x, -z, y (the root's own frame is the page's) */
function mkTimber(name, L, W, Tk, kind, fl, fr) {
  const root = new T.Group(); root.name = 'bench_' + name; const m = new T.Mesh(woodGeo(L, W, Tk, kind, fl, fr), MAT); m.rotation.x = -PI / 2; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m);
  return { name, root, mesh: m, L, W, T: Tk, kind, fl: !!fl, fr: !!fr, state: 'stock' };
}
function setLen(o, L, fl, fr) { o.L = L; o.fl = !!fl; o.fr = !!fr; const old = o.mesh.geometry; o.mesh.geometry = woodGeo(L, o.W, o.T, o.kind, o.fl, o.fr); old.dispose(); }
/* a frame screw: along its blueprint x, head at -x (the blueprint's screws point their length along the drive) */
function mkGenScrew(id) { const P = PCS[id], root = new T.Group(); root.name = 'bench_' + id; const g = screwGeo(P.L, P.W); g.applyMatrix4(new T.Matrix4().makeRotationZ(PI / 2)); const m = new T.Mesh(g, MAT); m.rotation.x = -PI / 2; m.castShadow = true; m.frustumCulled = false; root.add(m); return { root, mesh: m }; }

/* ---------------------------------------------------------------- the site in the page's world ---------------------------------------------------------------- */
const H = (x, z) => root.__li.H(x, z);
const GRID = { x0: -2.2, x1: 3.5, z0: -2.6, z1: 3.1 };   /* the work area round the frame, in the bench's own frame (the camp saw is no longer here) */
function g2w(x, z) { const c = Math.cos(V.yaw), s = Math.sin(V.yaw); return { x: V.ox + x * c + z * s, z: V.oz - x * s + z * c }; }
function w2g(x, z) { const c = Math.cos(V.yaw), s = Math.sin(V.yaw), dx = x - V.ox, dz = z - V.oz; return { x: dx * c - dz * s, z: dx * s + dz * c }; }
const gy = (x, z) => { const w = g2w(x, z); return H(w.x, w.z) - V.base; };
function sceneObstacles(scene) {
  const out = []; if (!scene) return out; const m4 = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), s3 = new T.Vector3(), bb = new T.Box3();
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || /^bench_/.test(o.name)) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, s3); if (hb * s3.y > .5 && rb * s3.x < 9) out.push([v.x, v.z, Math.min(2.5, rb * s3.x * .8), 'inst:' + o.name]); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .5 && r < 7 && bb.min.y > -2 && bb.max.y < 30) out.push([(bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, Math.min(3, r * .85), 'mesh:' + o.name + '/' + o.parent?.name]); } }); } catch (e) { ERR('obstacles', e); }
  return out;
}
function obstaclesFor(sim, scene, noShrub) {
  const obs = sceneObstacles(scene), items = (() => { try { return root.__li.world.items(); } catch (e) { return null; } })();
  if (items) { for (const t of items.trees || []) obs.push([t[0], t[1], 1.4, 'tree']); if (!noShrub) for (const t of items.shrubs || []) obs.push([t[0], t[1], .6, 'shrub']); for (const t of items.tents || []) obs.push([t[0], t[1], 3.2, 'tent']); for (const t of items.rocks || []) obs.push([t[0], t[1], 1.4, 'rock']); }
  const pl = sim.pl || {}; for (const p of pl.pieces || []) obs.push([p.x, p.z, Math.max(p.padR || 0, 3.4), 'piece:' + p.kind]); for (const w of pl.work || []) obs.push([w.x, w.z, 2.6, 'work']); for (const c of pl.clearAll || []) obs.push([c.x, c.z, c.r || 2, c.corridor ? 'corridor' : 'pad']);
  return obs;
}
/* a place for the new bench beside the camp: open, level, dry ground, clear of the yard (bays, apron, door), of the old bench and of whatever stands in the scene */
function findSite(sim, scene, P) {
  const yard = sim.pl.yard, YP = sim.YP || {}, rect = yard.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 }, ob0 = YP.bench || { x: yard.x, z: yard.z }, ob = P.anchor || ob0;
  let F = null; try { F = root.__li.world.camp(); } catch (e) { F = null; }
  const obs = obstaclesFor(sim, scene, P.noShrub).concat(P.extra || []);
  const cy = Math.cos(yard.yaw), sy = Math.sin(yard.yaw), toLocal = (x, z) => { const dx = x - yard.x, dz = z - yard.z; return [dx * cy - dz * sy, dx * sy + dz * cy]; };
  const pts = []; for (let x = GRID.x0; x <= GRID.x1 + 1e-6; x += .7) for (let z = GRID.z0; z <= GRID.z1 + 1e-6; z += .7) pts.push([x, z]);
  const feet = V.heads.map(h => [h.x, -h.y]), TC = [V.heads.reduce((q, h) => q + h.x, 0) / V.heads.length, -V.heads.reduce((q, h) => q + h.y, 0) / V.heads.length];
  let best = null; const dbg = V.findInfo = { tried: 0, ground: 0, obs: 0, yard: 0, frame: 0, obstacles: obs.length, level: P.name, dist: null, why: {} };
  const spread = P.spread, fspread = P.fspread, margin = P.margin, ym = P.ym, obR = P.obR;
  const RG = P.range || 34; for (let ox = ob.x - RG; ox <= ob.x + RG; ox += P.step) for (let oz = ob.z - RG; oz <= ob.z + RG; oz += P.step) {
    for (let k = 0; k < (P.anchor ? 1 : P.ny); k++) { const yaw = P.anchor ? P.yaw : k * 2 * PI / P.ny, c = Math.cos(yaw), s = Math.sin(yaw), W = (x, z) => ({ x: ox + x * c + z * s, z: oz - x * s + z * c });
      const tw = W(TC[0], TC[1]), dOb = hyp(tw.x - ob.x, tw.z - ob.z); if (dOb > 36 || (P.anchor ? dOb < 4.5 || (best && Math.abs(dOb - 6) > best.sc) : best && dOb > best.sc)) continue;
      const why = r => { const b = dOb < 8 ? '<8' : dOb < 12 ? '<12' : '<16'; const o = dbg.why[b] || (dbg.why[b] = {}); o[r] = (o[r] || 0) + 1; }; dbg.tried++;
      if (H(ox, oz) < 1.0) { why('sea'); continue; }
      let lo = 1e9, hi = -1e9, bad = false;
      for (const p of pts) { const w = W(p[0], p[1]), h = H(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (lo < 1.0 || hi - lo > spread) { bad = true; dbg.ground++; why(lo < 1.0 ? 'sea' : 'slope'); break; } }
      if (bad) continue;
      for (const p of pts) { const w = W(p[0], p[1]), l = toLocal(w.x, w.z);
        if (Math.max(-rect.left - ym - l[0], 0, l[0] - rect.right - ym) === 0 && Math.max(-rect.back - ym - l[1], 0, l[1] - rect.front - ym) === 0) { bad = true; dbg.yard++; why('yard'); break; }
        if (hyp(w.x - ob0.x, w.z - ob0.z) < obR) { bad = true; dbg.yard++; why('oldbench'); break; } if (P.occ) { const oc = occClear(P.occ, [w], .7); if (oc[0] < .6) { bad = true; dbg.obs++; why('occ'); break; } } if (false) { bad = true; dbg.yard++; why('oldbench'); break; } if (F && hyp(w.x - F.x, w.z - F.z) < 3.5) { bad = true; dbg.yard++; why('fire'); break; }
        for (const o of obs) if (hyp(o[0] - w.x, o[1] - w.z) < o[2] + margin) { bad = true; dbg.obs++; why(String(o[3]).replace(/[0-9]+/g, '')); break; } if (bad) break; }
      if (bad) continue;
      if (P.colW) { const cs = W(-1.05, 2.45), n = Math.ceil(hyp(cs.x - P.colW.x, cs.z - P.colW.z) / .5); for (let i = 0; i <= n && !bad; i++) { const x = P.colW.x + (cs.x - P.colW.x) * i / n, z = P.colW.z + (cs.z - P.colW.z) * i / n; if (occClear(P.occ, [{ x: x - .65, z: z - .65 }, { x: x + .65, z: z + .65 }], 1)[0] < .35) bad = true; } if (bad) { why('path'); continue; } }
      let fl = 1e9, fh = -1e9; for (const f of feet) { const w = W(f[0], f[1]), h = H(w.x, w.z); fl = Math.min(fl, h); fh = Math.max(fh, h); } if (fh - fl > fspread) { dbg.frame++; why('feet'); continue; }
      const toOb = Math.atan2(ob.x - tw.x, ob.z - tw.z), face = .6 * (1 - Math.cos(wrap(yaw - toOb))), sc = (hi - lo) * 3 + (fh - fl) * 6 + (P.anchor ? Math.abs(dOb - 6) : dOb + face);
      if (!best || sc < best.sc) best = { sc, ox, oz, yaw, lo, hi, fl, fh, dOb };
    } }
  if (best) dbg.dist = best.dOb;
  return best;
}
const REACH = 6;
const LADDER = [{ name: 'strict', spread: .55, fspread: .16, margin: .7, ym: 1.8, obR: 2.6, noShrub: false, step: 1, ny: 16 }, { name: 'close', spread: .7, fspread: .2, margin: .45, ym: 1.4, obR: 2.3, noShrub: true, step: 1, ny: 16 }];
function chooseSite(sim, scene, anchor) {
  const alts = []; let pick = null;
  for (const P0 of LADDER) { const P = Object.assign({}, P0, anchor || {}); const s = findSite(sim, scene, P); alts.push({ level: P.name, dist: s ? +s.dOb.toFixed(2) : null }); if (anchor) { if (s && (!pick || Math.abs(s.dOb - 6) < Math.abs(pick.dOb - 6) - .5)) pick = s; if (s && Math.abs(s.dOb - 6) < 1) break; continue; } if (s && (!pick || s.dOb < pick.dOb - 2)) pick = s; if (s && s.dOb <= REACH) break; }
  if (pick && V.findInfo) { V.findInfo.alts = alts; V.findInfo.dist = pick.dOb; V.findInfo.reach = REACH; } return pick;
}
/* g-bench-5: THE CAMP WORK AREA. The old camp bench is baked into the camp's one big mesh (against the hut), so the bounding-sphere obstacle list never saw it or the hut.
   Here every triangle of the scene that stands 0.2..12 m above the ground marks the 0.25 m cells under it (a roof marks the ground beneath it: nothing parks under it).
   The camp work area (the crab's own camp table with the tools, the saw station with the stock and the offcut rack, the crab's parking place, the collector's parking place)
   is laid out as one piece on open, level ground clear of every marked cell, and turned with the build site; the site then goes about 6 m from the camp table. */
const OCC = { c: .25, m: null };
function occGrid(scene) {
  const m = new Map(), C = OCC.c, a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), m4 = new T.Matrix4(), bb = new T.Box3();
  const mark = (x0, x1, z0, z1, tag) => { for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i + ',' + j; if (!m.has(k)) m.set(k, tag); } };
  const rel = v => v.y - H(v.x, v.z), up = r => r > .4 && r < 12;
  const own = o => { for (let p = o; p; p = p.parent) if (/^bench_/.test(p.name)) return true; return false; };
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || own(o) || (o.material && (o.material.transparent || o.material.colorWrite === false))) return; const g = o.geometry, pos = g.attributes.position; if (!pos) return; const tag = o.name || (o.parent && o.parent.name) || ('mesh' + pos.count + (o.material && o.material.name ? ':' + o.material.name : '') + (o.material && o.material.transparent ? ':tr' : ''));
    if (o.isInstancedMesh) { if (/grass|thrift/.test(tag)) return; if (!g.boundingBox) g.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); bb.copy(g.boundingBox).applyMatrix4(m4); const cy = H((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2);
      if (bb.max.y - Math.max(bb.min.y, cy) > .5 && bb.max.x - bb.min.x < 10 && bb.min.y < cy + 12) mark(bb.min.x, bb.max.x, bb.min.z, bb.max.z, 'inst:' + tag); } return; }
    const idx = g.index, n = idx ? idx.count : pos.count, M = o.matrixWorld;
    for (let t = 0; t + 2 < n; t += 3) { const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); d.fromBufferAttribute(pos, i2).applyMatrix4(M);
      const x0 = Math.min(a.x, b.x, d.x), x1 = Math.max(a.x, b.x, d.x), z0 = Math.min(a.z, b.z, d.z), z1 = Math.max(a.z, b.z, d.z); if (x1 - x0 > 10 || z1 - z0 > 10) continue;
      if (up(rel(a)) || up(rel(b)) || up(rel(d))) mark(x0, x1, z0, z1, tag); } }); } catch (e) { ERR('occ', e); }
  return m;
}
/* the clearance from a set of world points (their bounding rectangle) to the nearest marked cell: [metres, what] */
function occClear(m, wpts, reach) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of wpts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const C = OCC.c; let best = 1e9, tag = '';
  for (let i = Math.floor((x0 - reach) / C); i <= Math.floor((x1 + reach) / C); i++) for (let j = Math.floor((z0 - reach) / C); j <= Math.floor((z1 + reach) / C); j++) { const t = m.get(i + ',' + j); if (!t) continue;
    const cx0 = i * C, cz0 = j * C, dx = Math.max(cx0 - x1, 0, x0 - (cx0 + C)), dz = Math.max(cz0 - z1, 0, z0 - (cz0 + C)), dd = hyp(dx, dz); if (dd < best) { best = dd; tag = t; } }
  return [best, tag];
}
/* the collector's drive (bench frame points): its least clearance to the scene, 1.3 m wide, sampled every 0.25 m: [metres, what] */
function routeClear(m, pts) { let pc = 1e9, pt = '';
  for (let k = 0; k + 1 < pts.length; k++) { const A = pts[k], Z = pts[k + 1], n = Math.max(1, Math.ceil(hyp(Z.x - A.x, Z.z - A.z) / .25));
    for (let i = 0; i <= n; i++) { const x = A.x + (Z.x - A.x) * i / n, z = A.z + (Z.z - A.z) * i / n, oc = occClear(m, [g2w(x - .65, z - .65), g2w(x + .65, z + .65), g2w(x - .65, z + .65), g2w(x + .65, z - .65)], 1); if (oc[0] < pc) { pc = oc[0]; pt = oc[1]; } } }
  return [pc, pt]; }
/* a drive from A to B (bench frame) that keeps NEED clear of the scene: straight if it can, else through one or two waypoints round the obstacle (the shortest clear one) */
function findVia(A, B, NEED) {
  const m = OCC.m, len = p => { let l = 0; for (let k = 0; k + 1 < p.length; k++) l += hyp(p[k + 1].x - p[k].x, p[k + 1].z - p[k].z); return l; }, dry = w => { const q = g2w(w.x, w.z); return H(q.x, q.z) > 1.05; };
  if (!m) return { via: [], clear: null }; const direct = routeClear(m, [A, B]); if (direct[0] >= NEED) return { via: [], clear: +direct[0].toFixed(2), direct: +direct[0].toFixed(2) };
  const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2, R = Math.max(10, hyp(B.x - A.x, B.z - A.z) * .6), cand = []; for (let dx = -R; dx <= R + .01; dx += R / 20) for (let dz = -R; dz <= R + .01; dz += R / 20) cand.push({ x: cx + dx, z: cz + dz });
  const okLeg = (p, q) => routeClear(m, [p, q])[0] >= NEED, firstOk = cand.filter(w => dry(w) && okLeg(A, w));
  let best = null; for (const w of firstOk) if (okLeg(w, B)) { const l = len([A, w, B]); if (!best || l < best.l) best = { l, via: [w] }; }
  if (!best) { const by = p => (q, r) => hyp(q.x - p.x, q.z - p.z) - hyp(r.x - p.x, r.z - p.z), f1 = firstOk.sort(by(B)).slice(0, 60), second = cand.filter(dry).sort(by(A)).filter(w => okLeg(w, B)).slice(0, 60);
    for (const w of f1) for (const v of second) { const l = len([A, w, v, B]); if (best && l >= best.l) continue; if (okLeg(w, v)) best = { l, via: [w, v] }; } }
  const via = best ? best.via : []; return { via, clear: +routeClear(m, [A, ...via, B])[0].toFixed(2), direct: +direct[0].toFixed(2) };
}
/* the collector's drive camp -> site (to the approach beside the site), and the crab's walk from its parking place to the old camp bench */
function colRoute() {
  const Z = L3.COLSITE, pre = { x: Z.x - 1.2, z: Z.z + .2 }, r = findVia({ x: L3.COLCAMP.x, z: L3.COLCAMP.z }, pre, .45); L3.COLVIA = r.via;
  V.colRouteInfo = { direct: r.direct, clear: r.clear, via: r.via.map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]) };
  const C = L3.CBAPP, c = findVia({ x: L3.START[0], z: L3.START[1] }, { x: C[0], z: C[1] }, .3); L3.CBVIA = c.via; V.crabRouteInfo = { direct: c.direct, clear: c.clear, via: c.via.map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]) };
}
/* the camp's places, in the bench frame relative to the saw's centre */
const CAMPREL = { SAW: [0, 0], POST: -1.0, PILE: [2.1, -2.45], LC: [2.1, -.4], COL: [3.45, 1.15], OFFS: [.6, 1.2], SCRAP: [1.3, 1.2], ANCHOR: [-3.05, -1.85], START: [-3.05, .3] };   /* ANCHOR: the point the build site is kept about 6 m from (no object stands there) */
/* their footprints (estimates for the search; the page test measures the real boxes): [name, x0, x1, z0, z1] */
const CAMPBOX = [['crab parking', -4.3, -1.8, -.7, 1.3], ['saw station', -1.2, .35, -2.7, 1.65], ['stock pile', .8, 3.55, -2.7, -1.95],
  ['offcut rack', .3, 1.5, .9, 1.65], ['collector parking', 2.15, 4.5, .15, 1.75], ['crab loading stand', 1.1, 3.1, -1.6, .8]];
function campPts(cx, cz, yaw, x0, x1, z0, z1) { const c = Math.cos(yaw), s = Math.sin(yaw), out = []; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]]) out.push({ x: cx + x * c + z * s, z: cz - x * s + z * c }); return out; }
function chooseCamp2(sim, scene) {
  const YP = sim.YP, ob = YP.bench, m = OCC.m = occGrid(scene), yard = sim.pl.yard, rect = yard.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 }, cy = Math.cos(yard.yaw), sy = Math.sin(yard.yaw);
  const inYard = (x, z) => { const dx = x - yard.x, dz = z - yard.z, lx = dx * cy - dz * sy, lz = dx * sy + dz * cy; return lx > -rect.left - .6 && lx < rect.right + .6 && lz > -rect.back - .6 && lz < rect.front + .6; };
  const disc = []; for (const q of sim.pl.clearAll || []) if (q.corridor) disc.push([q.x, q.z, q.r || 1]); for (const b of YP.bays || []) disc.push([b.x, b.z, 2.2], [b.fx, b.fz, 1.6]); if (YP.apron) disc.push([YP.apron.x, YP.apron.z, (YP.apron.r || 2.4) + .6]); for (const q of YP.drops || []) disc.push([q.x, q.z, 1.4]); disc.push([YP.heap.x, YP.heap.z, 2]);
  const info = V.campInfo = { tried: 0, cells: m.size, near: {}, all: [] }; let best = null;
  for (const [k, t] of m) { const [i, j] = k.split(',').map(Number); if (hyp(i * OCC.c - ob.x, j * OCC.c - ob.z) < 30) info.near[t] = (info.near[t] || 0) + 1; }
  for (let r = 4; r <= 40.01; r += .5) { const NK = Math.max(24, Math.ceil(2 * PI * r / .8)); for (let k = 0; k < NK; k++) { const a = k * 2 * PI / NK, cx = ob.x + Math.cos(a) * r, cz = ob.z + Math.sin(a) * r; if (H(cx, cz) < 1.1) continue;
      for (let ky = 0; ky < 16; ky++) { const yaw = ky * PI / 8; info.tried++; let bad = false, lo = 1e9, hi = -1e9, clr = 1e9;
        for (const B of CAMPBOX) { const pts = campPts(cx, cz, yaw, B[1], B[2], B[3], B[4]);
          for (const p of pts) { const h = H(p.x, p.z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < 1.05) { bad = true; info.w = (info.w || 0) + 1; break; } for (const q of disc) if (hyp(q[0] - p.x, q[1] - p.z) < q[2]) { bad = true; info.d = (info.d || 0) + 1; break; } if (bad) break; }
          if (!bad && hi - lo > .8) info.s = (info.s || 0) + 1; if (bad || hi - lo > .8) { bad = true; break; } const oc = occClear(m, pts, 1.2); clr = Math.min(clr, oc[0]); if (oc[0] < .62) { bad = true; info.o = (info.o || 0) + 1; break; } }
        if (bad) continue; const sc = r + (hi - lo) * 6; info.all.push({ sc, x: cx, z: cz, yaw, r, lo, hi, clr }); if (!best || sc < best.sc) best = { sc, x: cx, z: cz, yaw, r, lo, hi, clr }; } }
    if (best && r > best.r + 8) break; }
  info.pick = best; const all = info.all.sort((a, b) => a.sc - b.sc); info.n = all.length; delete info.all;
  /* keep candidates at least 1.5 m apart, best first */
  const out = []; for (const c of all) if (!out.some(o => hyp(o.x - c.x, o.z - c.z) < 1.5 && o.yaw === c.yaw)) out.push(c); return out;
}

/* ---------------------------------------------------------------- the layout (bench frame: x right, y up from the base, z toward the viewer) ---------------------------------------------------------------- */
const L3 = { W: [0.9, 1.4], SAW: null, PILE: null, LC: null, OFFS: null, COLCAMP: null, COLSITE: { x: -1.05, z: 2.45, yaw: PI / 2 }, COLSTAND: [-1.0, 1.05], CB: null, START: null,
  PAD: { x0: -.5, x1: 2.3, z0: -1.4, z1: .95 }, STANDS: null };
const GRIP = .16, JAW_T = .02, JAW_OPEN = .04, Q_BASE = .13;
const BM = { MOUNT: [0, .62, -.16], LB: 1.3 };
const TLS = ['probe', 'grip', 'driver', 'scoop', 'tamper'];
const DROP = { probe: .41, grip: .24, driver: .14, scoop: .4, tamper: .46 };   /* from the ring at the wrist to the tool's lowest point (hanging) */
const SUPS = ['ledge1', 'ledge2'];
/* the bays under the shell, in the crab's own frame (metres; x to its left, y up, z forward): the left shell holds the grip, the probe and the two ledges, the right one the driver, the scoop and the tamper */
const BAY = { grip: ['l', .29, .76, .25], probe: ['l', .29, .76, .06], ledge1: ['l', .34, .83, -.1], ledge2: ['l', .34, .83, -.25], driver: ['r', -.29, .76, .25], scoop: ['r', -.29, .76, .03], tamper: ['r', -.29, .76, -.24] };
const W3 = { grp: null }, FIX = {}, PC = {}, STOCK = {}, OFF = [], TL = {}, SUP = {};
const DM = { hand: null, handT: null, v: 1.25, jaw: 1, jawT: 1, jawW: .225, quill: .09, quillT: .09, qv: .3, spin: 0, spinV: 0, hq: null, hqT: null, held: null, rel: null, tool: null, stow: true, screw: null, mag: [], tip: 0, tipT: 0, load: null };
const CRAB = { grp: null, model: null, mixer: null, walk: null, act: null, x: 0, z: 0, y: 0, yaw: PI, go: false, tx: 0, tz: 0, tyaw: PI, walking: false, ks: 1.6, ready: false, wait: false, sh: {} };
const COL = { grp: null, model: null, x: 0, z: 0, y: 0, yaw: PI / 2, go: false, tx: 0, tz: 0, tyaw: 0, ks: 1.6, ready: false, wait: false, cargo: new Map(), v: .95, walking: false };
const BOOM = { base: null, l1: null, el: null, l2: null, wr: null, wrist: null, M: null, E: null };
const DIRT = {};   /* per leg: dug (m3 of sand out), heap, scoopSand, returned, gravel (in the hole), lifts */
const TUB = { v0: 0, v: 0 };

/* ---------------------------------------------------------------- building the fixed things ---------------------------------------------------------------- */
function buildPad(g) {   /* the bare, level ground at the site: a sanded pad, its top at the base (y 0), its sides down to the ground */
  const P = L3.PAD; let lo = 0; for (let x = P.x0; x <= P.x1; x += .25) for (let z = P.z0; z <= P.z1; z += .25) lo = Math.min(lo, gy(x, z)); V.padLo = lo;
  let hi = -1e9; for (let x = P.x0; x <= P.x1; x += .25) for (let z = P.z0; z <= P.z1; z += .25) hi = Math.max(hi, gy(x, z)); V.padHi = hi;
  const h = -lo + .04; FIX.pad = part('bench_pad', a => { a.box(P.x1 - P.x0, h, P.z1 - P.z0, (P.x0 + P.x1) / 2, -h / 2, (P.z0 + P.z1) / 2, (c, n) => n.y > .5 ? 'sand' : 'sand2'); }); g.add(FIX.pad);
  FIX.marks = {}; V.legs.forEach((L, i) => { const m = part('bench_mark', a => { a.box(.04, .004, .12, 0, 0, 0, 'mark'); a.box(.12, .004, .04, 0, 0, 0, 'mark'); }); m.position.set(L.x, .003, L.z); m.visible = false; g.add(m); FIX.marks[i] = m; });
  FIX.headMarks = {}; V.legs.forEach((L, i) => { const m = part('bench_headmark', a => a.cyl(.032, .032, .003, 12, 0, 0, 0, 'mark')); m.position.set(L.x, V.headZ + .0022, L.z); m.visible = false; g.add(m); FIX.headMarks[i] = m; });
  /* the holes and the heaps: a hole is a rectangle on the pad (its colour says how deep it is open); a heap is a box of the sand that came out */
  FIX.holes = {}; FIX.heaps = {};
  V.legs.forEach((L, i) => { const hm = new T.Mesh(new T.BoxGeometry(V.vol.A / .28, .004, .28), new T.MeshStandardMaterial({ color: 0x1d1814, roughness: .95, flatShading: true })); hm.name = 'bench_hole_' + L.n; hm.position.set(L.x, .004, L.z); hm.visible = false; g.add(hm); FIX.holes[i] = hm;
    const sz = L.z > -.2 ? 1 : -1, hx = L.x, hz = L.z + sz * .56; const hp = part('bench_heap_' + L.n, a => a.box(1, 1, 1, 0, .5, 0, (c, n) => n.y > .5 ? 'sand' : 'sand2')); hp.position.set(hx, 0, hz); hp.scale.set(.5, .001, .34); hp.visible = false; g.add(hp); FIX.heaps[i] = hp;
    DIRT[i] = { dug: 0, heap: 0, scoop: 0, returned: 0, gravel: 0, lifts: 0 }; });
}
function legStand(i) { const L = V.legs[i], sx = L.x < .9 ? -1 : 1, sz = L.z > -.2 ? 1 : -1; return [L.x + sx * 1.2, L.z + sz * .3, Math.atan2(-sx, -sz * .25)]; }
function heapPos(i) { const hp = FIX.heaps[i]; return { x: hp.position.x, z: hp.position.z }; }
function buildSaw(g) {
  const S = L3.SAW, gb = gy(S.x, S.z - .5); V.bedTop = gb + S.bed; V.sawY = gb;
  FIX.saw = part('bench_camp_saw_station', a => {
    for (const zt of [S.z - 1.35, S.z + .25]) { const gz = gy(S.x, zt); a.box(.56, .06, .34, S.x, gz + S.bed - .09, zt, 'wood2'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(.05, S.bed - .1, .05, S.x + sx * .2, gz + (S.bed - .1) / 2, zt + sz * .12, 'wood', sz * .18, 0, sx * .12); a.box(.5, .04, .04, S.x, gz + .28, zt, 'wood'); }
    for (const sx of [-1, 1]) a.box(.04, .04, 3.0, S.x + sx * .045, V.bedTop - .02, S.z + .1, 'rail');
    const pg = gy(S.post, S.z); a.box(.1, 1.45, .1, S.post, pg + .725, S.z, 'wood'); a.box(.3, .04, .3, S.post, pg + .02, S.z, 'plate');
    a.box(.14, .22, .06, S.post + .03, pg + .55, S.z, 'iron'); a.box(.04, .22, .14, S.post, pg + .55, S.z + .04, 'iron');
  }); g.add(FIX.saw);
  const arm = FIX.sawArm = group('bench_camp_saw_arm', g); arm.position.set(S.post, V.sawY + 1.38, S.z);
  arm.add(part('bench_camp_saw_arm_bar', a => { a.box(S.x - S.post + .2, .06, .07, (S.x - S.post + .2) / 2, 0, 0, 'steelD'); a.cyl(.07, .07, .08, 10, 0, 0, 0, 'iron'); }));
  const car = FIX.sawCar = group('bench_camp_saw_carriage', arm); car.add(part('bench_camp_saw_car', a => { a.box(.14, .06, .1, 0, -.06, 0, 'yellow'); for (const sx of [-.1, .1]) a.cyl(.012, .012, .5, 6, sx, -.31, 0, 'steel'); a.box(.5, .1, .006, 0, -.58, 0, 'blade'); a.box(.5, .016, .008, 0, -.636, 0, 'steelD'); a.box(.12, .12, .05, .34, -.58, 0, 'wood'); }));
}
function pieceKind(row) { return row.material === 'steel' ? 'steel' : /strip|post|board_|brace/.test(row.stock_id) ? 'pine' : 'scaffold'; }
function buildPile(g) {
  const P = L3.PILE, f = gy(P.x, P.z), by = f + .1; FIX.pile = part('bench_camp_pile_bearers', a => { for (const sx of [-1, 1]) a.box(.1, .1, .4, P.x + sx * 1.0, f + .05, P.z, 'wood'); }); g.add(FIX.pile);
  const rows = V.frows.filter(r => !/^strip_/.test(r.stock_id)).concat(V.rows).reverse(); let y = by;   /* bottom to top: the top's stock at the bottom, the frame's (cut first) on top */
  rows.forEach((r, i) => { const L = r.stock_LWT[0], W = r.stock_LWT[1], Tk = r.stock_LWT[2], o = mkTimber(r.stock_id, L, W, Tk, pieceKind(r), false, false); o.row = r; o.sid = r.stock_id; o.cuts = 0;
    o.root.position.set(P.x + (i % 2 ? .03 : -.02), y + Tk / 2, P.z + (i % 3 - 1) * .09); o.root.rotation.y = (i % 2 ? .012 : -.01); y += Tk; g.add(o.root); o.state = 'pile'; STOCK[o.sid] = o; });
}
function buildOffs(g) { const O = L3.OFFS, fo = gy(O.x, O.z); V.offF = fo; FIX.offs = part('bench_camp_offcut_bearers', a => { for (const x of [O.x - .22, O.x + .22]) a.box(.08, .08, .4, x, fo + .04, O.z, 'wood'); a.box(.12, .08, .3, L3.SCRAP[0], gy(L3.SCRAP[0], O.z) + .04, O.z, 'wood'); }); g.add(FIX.offs); V.offY = fo + .08; V.scrapY = gy(L3.SCRAP[0], O.z) + .08; }
/* the tools: each hangs from a ring at the wrist; on the camp bench and in the shell bays they stand in the same pose */
function buildTools(g) {
  const tag = { grip: 'yellow', probe: 'red', driver: 'blue', scoop: 'green', tamper: 'orange' };
  const mk = (k, f) => { const t = group('bench_tool_' + k, g); t.add(part('bench_tool_' + k + '_body', a => { a.cyl(.04, .04, .02, 10, 0, 0, 0, 'iron', 'x'); a.cyl(.045, .045, .014, 10, 0, -.04, 0, tag[k]); f(a, t); })); TL[k] = { kind: k, grp: t, at: 'bench' }; return t; };
  const gt = mk('grip', a => { a.cyl(.035, .035, .06, 8, 0, -.07, 0, 'iron'); a.box(.3, .05, .1, 0, -.1, 0, 'iron'); a.box(.3, .054, .06, 0, -.1, 0, 'yellow'); });
  gt.userData.jaws = [-1, 1].map(sz => { const j = part('bench_grip_jaw', a => { a.box(.26, .13, JAW_T, 0, -.155, 0, 'iron'); a.box(.264, .016, JAW_T + .004, 0, -.095, 0, 'yellow'); a.box(.24, .03, JAW_T + .006, 0, -.215, 0, 'steelD'); }); j.userData.sz = sz; gt.add(j); return j; });
  mk('probe', a => { a.cyl(.016, .016, .3, 8, 0, -.2, 0, 'steel'); a.cyl(.026, .026, .03, 8, 0, -.12, 0, 'yellow'); a.cyl(.016, .004, .06, 8, 0, -.37, 0, 'steel'); a.cyl(.012, .012, .02, 8, 0, -.4, 0, 'red'); });
  const dt = mk('driver', a => { a.cyl(.03, .03, .08, 8, 0, -.07, 0, 'iron'); a.cyl(.036, .036, .02, 8, 0, -.115, 0, 'yellow'); a.box(.03, .05, .2, .045, -.08, 0, 'steelD'); });
  const q = dt.userData.quill = group('bench_driver_quill', dt); q.add(part('bench_driver_shaft', a => a.cyl(.011, .011, 1, 8, 0, -.5, 0, 'steel'))); const sk = dt.userData.sock = group('bench_driver_socket', q);
  sk.add(part('bench_driver_sock', a => { a.cyl(.028, .028, .026, 8, 0, -.011, 0, 'iron'); a.cyl(.03, .03, .008, 8, 0, .004, 0, 'yellow'); a.box(.012, .02, .012, .03, -.01, 0, 'yellow'); }));
  const sc = mk('scoop', a => { a.cyl(.016, .016, .26, 8, 0, -.17, 0, 'steelD'); a.box(.24, .012, .2, 0, -.36, 0, 'steel'); for (const sx of [-1, 1]) a.box(.012, .07, .2, sx * .114, -.33, 0, 'steel'); a.box(.24, .07, .012, 0, -.33, -.094, 'steel'); });
  const load = sc.userData.load = part('bench_scoop_load', a => a.box(.2, .05, .16, 0, 0, 0, 'sand')); load.position.set(0, -.33, .005); load.visible = false; sc.add(load);
  const gl = sc.userData.gload = part('bench_scoop_gravel', a => a.box(.2, .05, .16, 0, 0, 0, 'gravel')); gl.position.set(0, -.33, .005); gl.visible = false; sc.add(gl);
  mk('tamper', a => { a.cyl(.016, .016, .36, 8, 0, -.24, 0, 'steelD'); a.box(.17, .025, .17, 0, -.445, 0, 'iron'); a.box(.1, .03, .1, 0, -.42, 0, 'orange'); });
  /* the two clip-on ledges: blocks the grip carries; they ride in the left shell with the small tools */
  for (const k of SUPS) { const r = group('bench_sup_' + k, g); r.add(part('bench_sup_' + k + '_block', a => { a.box(.1, .04, .06, 0, 0, 0, 'purple'); a.box(.1, .05, .012, 0, -.04, -.036, 'steelD'); })); SUP[k] = { kind: k, root: r, at: 'bench', W: .06, L: .1, T: .04, id: k, sup: true }; }
}
/* where each tool and ledge lies on the camp's old bench (its top, along its length) */
/* the crab's workshop (owner, 7 Dec): at the end its tools live on the new bench top, each in a fixed place along the back board */
function homeSpot(k) { const i = TLS.concat(SUPS).indexOf(k); return { x: .22 + i * .23, y: V.topZ + (SUPS.includes(k) ? .02 : DROP[k] + .005), z: -.4 }; }
const spotOf = (k, at) => at === 'home' ? homeSpot(k) : benchSpot(k);
function benchSpot(k) { const i = TLS.concat(SUPS).indexOf(k), C = V.cbTop; const u = (i - 3) * .27; return { x: C.x + C.ax * u + C.fx * .12, y: C.y + (SUPS.includes(k) ? .02 : DROP[k] + .005), z: C.z + C.az * u + C.fz * .12 }; }
function buildBoom(g) {
  const u = BOOM, mk = (n, f) => { const m = part('bench_boom_' + n, f); g.add(m); return m; };
  u.base = mk('base', a => { a.cyl(.13, .16, .1, 10, 0, -.06, 0, 'iron'); a.cyl(.1, .1, .1, 10, 0, .01, 0, 'rust'); }); u.l1 = mk('l1', a => { a.box(.13, .12, 1, 0, 0, .5, 'cream'); a.box(.138, .128, .16, 0, 0, .3, 'blue'); });
  u.el = mk('el', a => a.cyl(.075, .075, .15, 10, 0, 0, 0, 'rust', 'x')); u.l2 = mk('l2', a => { a.box(.11, .105, 1, 0, 0, .5, 'cream'); a.box(.118, .113, .12, 0, 0, .94, 'yellow'); }); u.wr = mk('wr', a => a.cyl(.055, .055, .07, 8, 0, .02, 0, 'iron'));
  u.wrist = new T.Vector3(); u.M = new T.Vector3(); u.E = new T.Vector3();
}
const _look = { v: null };
function buildMount(cg) { const k = CRAB.ks, x = BM.MOUNT[0] * k, z = BM.MOUNT[2] * k, top = BM.MOUNT[1] * k - .11, bot = .36 * k;
  const m = BOOM.mount = part('bench_boom_mount', a => { a.cyl(.07, .09, top - bot, 10, x, (top + bot) / 2, z, 'iron'); a.cyl(.15, .15, .03, 12, x, top - .015, z, 'steelD'); a.cyl(.12, .14, .04, 10, x, bot + .02, z, 'steelD'); });
  m.userData.top = top; m.userData.x = x; m.userData.z = z; cg.add(m); }
function span(m, A, B) { m.position.copy(A); const d = B.distanceTo(A); if (d < 1e-5) { m.visible = false; return; } m.visible = true; const par = m.parent; if (par) par.updateMatrixWorld(true); const w = _look.v || (_look.v = new T.Vector3()); w.copy(B); if (par) par.localToWorld(w); m.lookAt(w); m.scale.z = d; }

/* ---------------------------------------------------------------- the collector: the camp's collector model, its carrier bed and pannier drawn by this file ---------------------------------------------------------------- */
const CB = { BY: 1.02, PX: .74, PY: .56 };   /* the bed's top (collector frame, metres), the pannier's centre x and its top */
function buildCollectorKit(cg) {
  const B = CB.BY; FIX.colKit = part('bench_col_kit', a => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(.05, B - .55, .05, sx * .36, .55 + (B - .55) / 2, sz * .62 - .1, 'iron');
    a.box(.98, .04, 2.1, 0, B - .02, -.33, 'wood2'); for (const sz of [-1.25, -.4, .5]) a.box(1.0, .03, .06, 0, B - .045, sz, 'iron');
    for (const sx of [-1, 1]) a.box(.03, .1, .06, sx * .5, B + .05, .7 - .1, 'iron');   /* chocks at the bed's ends */
    a.box(.42, .05, 1.5, CB.PX, CB.PY - .025, -.05, 'steelD'); for (const sz of [-1, 1]) a.box(.05, CB.PY - .3, .05, CB.PX - .18, .3 + (CB.PY - .3) / 2, sz * .6 - .05, 'iron'); a.box(.42, .1, .03, CB.PX, CB.PY + .03, .7, 'iron'); a.box(.03, .1, 1.5, CB.PX + .2, CB.PY + .03, -.05, 'iron');
    /* the screw block (in the pannier, front) and the gravel tub (rear) */
    a.box(.16, .07, .5, CB.PX, CB.PY + .035, .35, 'block');
    a.box(.4, .03, .4, CB.PX, CB.PY + .015, -.38, 'iron'); for (const s of [-1, 1]) { a.box(.02, .2, .4, CB.PX + s * .19, CB.PY + .1, -.38, 'iron'); a.box(.4, .2, .02, CB.PX, CB.PY + .1, -.38 + s * .19, 'iron'); }
  }); cg.add(FIX.colKit);
  const gv = FIX.gravel = part('bench_col_gravel', a => a.box(.36, 1, .36, 0, .5, 0, 'gravel')); gv.position.set(CB.PX, CB.PY + .03, -.38); cg.add(gv);
  FIX.colKit.add(part('bench_col_holes', a => { for (const h of V.holes) a.cyl(.007, .007, .003, 6, h.x, h.y + .0015, h.z, 'dark'); }));
}
function makeHoles() { V.holes = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 14; i++) V.holes.push({ x: CB.PX + (r - 1) * .045, z: .35 - .24 + i * .037, y: CB.PY + .07 }); }
function setGravel() { const g = FIX.gravel; if (g) { g.scale.y = Math.max(.001, TUB.v / (.36 * .36)); g.visible = TUB.v > 1e-6; } }
const _cq = { q: null, q2: null, v: null };
function colQ() { return (_cq.q || (_cq.q = new T.Quaternion())).setFromAxisAngle(new T.Vector3(0, 1, 0), COL.yaw); }
function colW(lp, out) { const c = Math.cos(COL.yaw), s = Math.sin(COL.yaw); return (out || new T.Vector3()).set(COL.x + lp.x * c + lp.z * s, COL.y + lp.y, COL.z - lp.x * s + lp.z * c); }
function colL(wp) { const c = Math.cos(COL.yaw), s = Math.sin(COL.yaw), dx = wp.x - COL.x, dz = wp.z - COL.z; return new T.Vector3(dx * c - dz * s, wp.y - COL.y, dx * s + dz * c); }
function toCargo(obj, wp, wq) { COL.cargo.set(obj, { lp: colL(wp), lq: colQ().clone().invert().multiply(wq) }); }
function fromCargo(obj) { COL.cargo.delete(obj); }
function poseCargo() { const q = colQ(), v = _cq.v || (_cq.v = new T.Vector3()); for (const [o, c] of COL.cargo) { colW(c.lp, v); o.position.copy(v); o.quaternion.copy(q).multiply(c.lq); } }
function loadCollector() {
  if (COL.wait) return; COL.wait = true;
  const done = () => { try { const b64 = root.LI_COLLECTOR_LIVE_B64; if (!b64 || !T.GLTFLoader) { V.failed = 'the collector model file did not load'; return; } const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    new T.GLTFLoader().parse(buf.buffer, '', gl => { const m = gl.scene; m.name = 'bench_col_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; });
      m.scale.setScalar(COL.ks); const g = COL.grp = new T.Group(); g.name = 'bench_collector'; g.add(m); COL.model = m; W3.grp.add(g); buildCollectorKit(g); setGravel(); COL.ready = true; poseCol(); }, e => { V.failed = 'the collector model did not parse'; ERR('col', e); }); } catch (e) { ERR('col', e); V.failed = 'the collector model did not load'; } };
  if (root.LI_COLLECTOR_LIVE_B64) { done(); return; }
  const s = document.createElement('script'); s.src = '../assets/collector/collector_live_b64.js'; s.onload = done; s.onerror = () => { V.failed = 'the collector model file is missing'; }; document.head.appendChild(s);
}
function poseCol() { if (!COL.grp) return; COL.y = gy(COL.x, COL.z) + .02; COL.grp.position.set(COL.x, COL.y, COL.z); COL.grp.rotation.y = COL.yaw; }
function colStep(dt) {
  COL.walking = false; if (!COL.go) return; const dx = COL.tx - COL.x, dz = COL.tz - COL.z, d = hyp(dx, dz);
  if (d > .03) { const want = Math.atan2(dx, dz), da = wrap(want - COL.yaw); COL.walking = true; COL.yaw += clamp(da, -1.2 * dt, 1.2 * dt); if (Math.abs(da) < .15) { const ds = Math.min(d, COL.v * dt); COL.x += Math.sin(COL.yaw) * ds; COL.z += Math.cos(COL.yaw) * ds; } }
  else { const da = wrap(COL.tyaw - COL.yaw); if (Math.abs(da) > .01) { COL.walking = true; COL.yaw += clamp(da, -1.2 * dt, 1.2 * dt); } else { COL.yaw = COL.tyaw; COL.go = false; } }
}
function* colDrive(x, z, yaw) { COL.go = true; COL.tx = x; COL.tz = z; COL.tyaw = yaw; yield until(() => !COL.go); }
/* camp -> site (or back) along the route colRoute() found: the waypoints, the approach beside the site, the parking place */
function* colAlong(toSite) { const Z = L3.COLSITE, A = L3.COLCAMP, pre = { x: Z.x - 1.2, z: Z.z + .2 }, via = L3.COLVIA || [], P = toSite ? [...via, pre, Z] : [pre, ...via.slice().reverse(), A];
  if (!toSite && hyp(COL.x - A.x, COL.z - A.z) < .1) return; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[k + 1]; yield* colDrive(p.x, p.z, q ? Math.atan2(q.x - p.x, q.z - p.z) : (toSite ? Z.yaw : A.yaw)); } }

/* ---------------------------------------------------------------- the pieces ---------------------------------------------------------------- */
function buildScrews(g) {   /* every screw of both plans stands in the collector's block: the frame's 32 first, then the top's 10 */
  const ids = V.fscrews.concat(V.screws);
  ids.forEach((id, i) => { const P = PCS[id], h = V.holes[i]; let o;
    if (P.gen) o = mkGenScrew(id); else { const root = new T.Group(); root.name = 'bench_' + id; const m = new T.Mesh(screwGeo(P.L, P.W), MAT); m.castShadow = true; m.frustumCulled = false; root.add(m); o = { root, mesh: m }; }
    g.add(o.root); PC[id] = { id, root: o.root, mesh: o.mesh, L: P.L, W: P.W, T: P.T, state: 'block', screw: true, hole: i, gen: !!P.gen };
    const hw = colW(new T.Vector3(h.x, h.y + P.L / 2 - .014, h.z)), q = P.gen ? new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0)) : new T.Quaternion(); o.root.position.copy(hw); o.root.quaternion.copy(q); toCargo(o.root, hw, q); });
  for (const id in PCS) if (!PCS[id].screw) PC[id] = { id, root: null, state: 'stock', L: PCS[id].L, W: PCS[id].W, T: PCS[id].T, gen: !!PCS[id].gen };
}
const finalPose = id => { const P = PCS[id], c = bp(P.c); return { x: c.x, y: c.y, z: c.z, yaw: rad(P.rpy[2]) }; };
function finalM(id) { const P = PCS[id], c = bp(P.c); return { p: new T.Vector3(c.x, c.y, c.z), q: bpQ(P.rpy) }; }
function placeFinal(P) { const f = finalPose(P.id); P.root.position.set(f.x, f.y, f.z); if (P.gen) P.root.quaternion.copy(bpQ(PCS[P.id].rpy)); else P.root.rotation.set(0, P.screw ? 0 : f.yaw, 0); P.state = 'installed'; }
/* the buried and terrain pieces of the frame (bed, fill) are made when the model installs them: they are the gravel and sand the crab put there */
function mkBuried(id) { const P = PCS[id], kind = /bed/.test(P.kind) ? 'gravel' : 'sand', o = mkTimber(id, P.L, P.W, P.T, kind); W3.grp.add(o.root); Object.assign(PC[id], { root: o.root, mesh: o.mesh }); placeFinal(PC[id]); }
/* the key and its two screws ride on their post once fitted: their pose is the post's, times where the blueprint puts them on it */
const ATT = new Map();
function attach(post, id) { const a = finalM(post), b = finalM(id), ma = new T.Matrix4().compose(a.p, a.q, new T.Vector3(1, 1, 1)), mb = new T.Matrix4().compose(b.p, b.q, new T.Vector3(1, 1, 1)); const rel = ma.invert().multiply(mb); if (!ATT.has(post)) ATT.set(post, []); ATT.get(post).push({ id, rel }); }
function attPose(post, id) { const P = PC[post], e = (ATT.get(post) || []).find(o => o.id === id); const m = new T.Matrix4().compose(P.root.position, P.root.quaternion, new T.Vector3(1, 1, 1)).multiply(e.rel), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); m.decompose(p, q, s); return { p, q }; }
function poseAttached() { for (const [post, list] of ATT) { const P = PC[post]; if (!P.root) continue; for (const e of list) { const Q = PC[e.id]; if (!Q.root || !Q.att) continue; const r = attPose(post, e.id); Q.root.position.copy(r.p); Q.root.quaternion.copy(r.q); } } }

/* ---------------------------------------------------------------- the crab ---------------------------------------------------------------- */
function loadCrab() {
  if (CRAB.wait) return; CRAB.wait = true;
  const done = () => { try { if (CRAB.model) return; const b64 = root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]; if (!b64 || !T.GLTFLoader) { V.failed = 'the crab model file did not load'; return; } const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    new T.GLTFLoader().parse(buf.buffer, '', gl => { const m = gl.scene; m.name = 'bench_crab_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material && o.material.name === 'Glow') { o.material = o.material.clone(); if (o.material.emissive) o.material.emissive.setRGB(0, 0, 0); o.material.emissiveIntensity = 0; } });
      m.scale.setScalar(CRAB.ks); const g = CRAB.grp = new T.Group(); g.name = 'bench_crab'; g.add(m); CRAB.model = m; W3.grp.add(g); CRAB.mixer = new T.AnimationMixer(m); const clip = (gl.animations || []).find(c => c.name === 'walk'); if (clip) { CRAB.act = CRAB.mixer.clipAction(clip); CRAB.act.play(); CRAB.act.paused = false; CRAB.mixer.update(0); }
      buildMount(g); buildShells(m); CRAB.x = L3.START[0]; CRAB.z = L3.START[1]; CRAB.yaw = L3.START[2]; CRAB.ready = true; poseCrab(); }, e => { V.failed = 'the crab model did not parse'; ERR('crab', e); }); } catch (e) { ERR('crab', e); V.failed = 'the crab model did not load'; } };
  if (root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]) { done(); return; }
  const s = document.createElement('script'); s.src = '../assets/collector/world_robots/robot_' + CRAB_HASH + '_live.js'; s.onload = done; s.onerror = () => { V.failed = 'the crab model file is missing'; }; document.head.appendChild(s);
}
/* the two shell halves lift on a hinge along their front edge (the collector's wing cases in garden_plot.js, made simpler: one turn about x, the rear going up and over) */
const SHELL_OPEN = 1.75;
function buildShells(m) { for (const [side, name] of [['l', 'shell_l'], ['r', 'shell_r']]) { const sh = m.getObjectByName(name); if (!sh) continue; const g = sh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
  CRAB.sh[side] = { sh, p0: sh.position.clone(), q0: sh.quaternion.clone(), piv: new T.Vector3(sh.position.x, sh.position.y + bb.max.y, sh.position.z + bb.max.z), t: 0, tT: 0 }; } }
function poseShells(dt) { for (const k in CRAB.sh) { const s = CRAB.sh[k]; s.t = toward(s.t, s.tT, 1.6 * dt); const e = s.t * s.t * (3 - 2 * s.t), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), SHELL_OPEN * e); s.sh.quaternion.copy(q).multiply(s.q0); s.sh.position.copy(s.p0).sub(s.piv).applyQuaternion(q).add(s.piv); } }
function* shell(side, open) { const s = CRAB.sh[side]; if (!s) return; s.tT = open ? 1 : 0; yield until(() => s.t === s.tT); }
function crabL2W(x, y, z, out) { const s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw); return (out || new T.Vector3()).set(CRAB.x + z * s + x * c, CRAB.y + y, CRAB.z + z * c - x * s); }
function bayW(k) { const b = BAY[k]; return crabL2W(b[1], b[2], b[3]); }
function poseCrab() { if (!CRAB.grp) return; CRAB.y = gy(CRAB.x, CRAB.z) + .02; CRAB.grp.position.set(CRAB.x, CRAB.y, CRAB.z); CRAB.grp.rotation.y = CRAB.yaw; }
function crabStep(dt) {
  CRAB.walking = false; if (!CRAB.go) return;
  const dx = CRAB.tx - CRAB.x, dz = CRAB.tz - CRAB.z, d = hyp(dx, dz);
  if (d > .03) { const want = Math.atan2(dx, dz), da = wrap(want - CRAB.yaw); CRAB.walking = true; if (Math.abs(da) > .12) { CRAB.yaw += clamp(da, -1.7 * dt, 1.7 * dt); }
    else { CRAB.yaw += clamp(da, -1.7 * dt, 1.7 * dt); const ds = Math.min(d, .85 * dt); CRAB.x += Math.sin(CRAB.yaw) * ds; CRAB.z += Math.cos(CRAB.yaw) * ds; } }
  else { const da = wrap(CRAB.tyaw - CRAB.yaw); if (Math.abs(da) > .01) { CRAB.walking = true; CRAB.yaw += clamp(da, -1.7 * dt, 1.7 * dt); } else { CRAB.yaw = CRAB.tyaw; CRAB.go = false; } }
  if (CRAB.walking && CRAB.mixer) CRAB.mixer.update(dt * 1.6);
}

/* ---------------------------------------------------------------- the boom and the head ---------------------------------------------------------------- */
function mountPos(out) { const k = CRAB.ks, s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw), mx = BM.MOUNT[0] * k, mz = BM.MOUNT[2] * k; return out.set(CRAB.x + mz * s + mx * c, CRAB.y + BM.MOUNT[1] * k, CRAB.z + mz * c - mx * s); }
/* the hand's rest: ahead of the crab and up; further and higher when it carries a piece (so a long piece is clear of the head and the shell) */
function stowPoint(out) { mountPos(out); const s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw), far = DM.held && (!DM.held.sup || DM.held.id === 'jig') ? 1.3 : .95, up = DM.held && !DM.held.sup ? .78 : DM.held ? .84 : .62; out.x += s * far; out.z += c * far; out.y += up; return out; }
const _tmp = { m: null, v: null, q: null, up: null };
/* the lamp sits on the crab's front (crab-local x -.08..+.05, y .94..1.11, z .39...53). With a piece in the hand, a straight move that passes over it in plan
   first rises until the piece's lowest point clears the lamp top by 6 cm, then goes level until it is past; the target itself is not changed */
const _ov = { c: null, w: null };
function overLamp(D) {
  const T0 = D.handT, P = D.held; if (!P || !P.root || !CRAB.grp) return T0;
  if (!_ov.c) { _ov.c = new T.Vector3(); _ov.w = new T.Vector3(); }
  const G = W3.grp; G.updateMatrixWorld(true); const c = G.worldToLocal(CRAB.grp.localToWorld(_ov.c.set(-.017, 1.106, .457))), bw = new T.Box3().setFromObject(P.root), bb = new T.Box3().setFromPoints([G.worldToLocal(bw.min.clone()), G.worldToLocal(bw.max.clone())]), R = .2 + .5 * hyp(bb.max.x - bb.min.x, bb.max.z - bb.min.z);   /* (the hand lives in the island group's space) */
  const segD = (ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 > 1e-9 ? clamp(((c.x - ax) * vx + (c.z - az) * vz) / l2, 0, 1) : 0; return hyp(ax + vx * t - c.x, az + vz * t - c.z); };
  if (segD(D.hand.x, D.hand.z, T0.x, T0.z) > R) return T0;
  const need = c.y + .06 + (D.hand.y - bb.min.y);
  if (T0.y >= need) return T0;
  if (hyp(T0.x - D.hand.x, T0.z - D.hand.z) < .005) return T0;   /* above a target that is itself near the lamp: straight down onto it */
  if (D.hand.y < need - .002) return _ov.w.set(D.hand.x, need, D.hand.z);
  return _ov.w.set(T0.x, D.hand.y, T0.z);
}
const yawQ = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a);
function tickHand(dt) {
  const D = DM; if (!_tmp.m) { _tmp.m = new T.Vector3(); _tmp.v = new T.Vector3(); }
  if (D.stow) stowPoint(D.handT);
  const Tg = overLamp(D);   /* a carried piece goes up and over the head lamp, never through it */
  const dx = Tg.x - D.hand.x, dy = Tg.y - D.hand.y, dz = Tg.z - D.hand.z, dl = hyp(dx, dy, dz), sv = D.v * dt; if (dl <= sv) D.hand.copy(Tg); else { D.hand.x += dx * sv / dl; D.hand.y += dy * sv / dl; D.hand.z += dz * sv / dl; }
  D.hq.rotateTowards(D.hqT, 2.6 * dt); D.jaw = toward(D.jaw, D.jawT, 1.6 * dt); D.quill = toward(D.quill, D.quillT, D.qv * dt); D.spin += D.spinV * dt; D.tip = toward(D.tip, D.tipT, 2.4 * dt);
}
const _M = { a: null, b: null };
function headM(out) { const D = DM; return out.compose(BOOM.wrist, D.hq, new T.Vector3(1, 1, 1)); }
function poseBoom() {
  const u = BOOM, D = DM, M0 = mountPos(u.M), L = BM.LB, hx = D.hand.x - M0.x, hz = D.hand.z - M0.z, r = hyp(hx, hz), hy = D.hand.y - M0.y; let d = hyp(r, hy); const raw = d; d = clamp(d, .45, 2 * L - .01);
  const psi = Math.atan2(hx, hz), a1 = Math.atan2(hy, r) + Math.acos(clamp(d / (2 * L), -1, 1)), s = Math.sin(psi), c = Math.cos(psi), E = u.E.set(M0.x + s * Math.cos(a1) * L, M0.y + Math.sin(a1) * L, M0.z + c * Math.cos(a1) * L);
  const dir = _tmp.v.set(D.hand.x - E.x, D.hand.y - E.y, D.hand.z - E.z); const dl = dir.length(); if (dl > 1e-6) dir.multiplyScalar(1 / dl); const W = u.wrist.set(E.x + dir.x * L, E.y + dir.y * L, E.z + dir.z * L);
  if (V.started) V.reachErr = Math.max(V.reachErr, raw - (2 * L - .01) > .002 ? raw - (2 * L - .01) : 0); u.base.position.copy(M0); u.base.rotation.y = psi; span(u.l1, M0, E); u.el.position.copy(E); u.el.rotation.set(0, psi, 0); span(u.l2, E, W); u.wr.position.copy(W);
  /* the heads: the one on the wrist hangs (or is turned) as the head quaternion says; the others are on the camp bench or in their bay under the shell */
  for (const k of TLS) { const t = TL[k]; if (t.at === 'hand') { t.grp.position.copy(W); t.grp.quaternion.copy(D.hq); t.grp.visible = true; }
    else if (t.at === 'shell') { t.grp.position.copy(bayW(k)); t.grp.quaternion.copy(yawQ(CRAB.yaw)); t.grp.visible = (CRAB.sh[BAY[k][0]] || { t: 1 }).t > .3; }
    else { const b = spotOf(k, t.at); t.grp.position.set(b.x, b.y, b.z); t.grp.quaternion.copy(yawQ(t.at === 'home' ? 0 : V.cbYaw)); t.grp.visible = true; } }
  for (const k of SUPS) { const t = SUP[k]; if (t.at === 'shell') { t.root.position.copy(bayW(k)); t.root.quaternion.copy(yawQ(CRAB.yaw)); t.root.visible = (CRAB.sh.l || { t: 1 }).t > .3; } else if (t.at === 'bench' || t.at === 'home') { const b = spotOf(k, t.at); t.root.position.set(b.x, b.y, b.z); t.root.quaternion.copy(yawQ(t.at === 'home' ? 0 : V.cbYaw)); t.root.visible = true; } else t.root.visible = true; }
  const gt = TL.grip.grp; for (const j of gt.userData.jaws) j.position.z = j.userData.sz * (D.jawW / 2 + JAW_T / 2 + JAW_OPEN * D.jaw);
  const dt = TL.driver.grp.userData; dt.quill.position.y = -(Q_BASE + D.quill); dt.quill.children[0].scale.y = Math.max(.01, Q_BASE + D.quill - .12); dt.quill.children[0].position.y = -.06; dt.sock.position.y = 0; dt.sock.rotation.y = D.spin; dt.quill.children[0].rotation.y = D.spin;
  const sc = TL.scoop.grp.userData; sc.load.visible = D.load === 'sand'; sc.gload.visible = D.load === 'gravel';
  /* a held piece is rigid in the jaws: its pose is the head's times the grasp (taken when the jaws shut) */
  const P = D.held; if (P && P.root && D.rel) { const m = headM(_M.a || (_M.a = new T.Matrix4())).multiply(D.rel), s3 = new T.Vector3(); m.decompose(P.root.position, P.root.quaternion, s3); }
  const S = D.screw; if (S) { const dn = new T.Vector3(0, -1, 0).applyQuaternion(D.hq), head = W.clone().addScaledVector(dn, Q_BASE + D.quill + .004);
    if (S.gen) { S.root.position.copy(head).addScaledVector(dn, S.L / 2); if (S.feed !== undefined && S.feed < 1) S.root.position.lerpVectors(S.from, S.root.position.clone(), S.feed); S.root.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dn); }
    else { S.root.position.copy(head).addScaledVector(dn, S.L / 2); S.root.rotation.set(0, D.spin, 0); } }
  /* the magazine: the loaded frame screws ride in a strip on the driver's side */
  if (D.mag.length) { const hm = headM(_M.b || (_M.b = new T.Matrix4())); D.mag.forEach(S => { const i = S.magi; const lp = new T.Vector3(.062, -.03 - (i % 12) * .0, -.09 + (i % 12) * .016).add(new T.Vector3(i >= 12 ? .012 : 0, 0, 0)).applyMatrix4(hm); if (S.slide !== undefined && S.slide < 1) { S.root.position.lerpVectors(S.from, lp, S.slide); } else S.root.position.copy(lp); S.root.quaternion.copy(DM.hq).multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0))); }); }
}

/* ---------------------------------------------------------------- the script: a generator of physical acts; each act waits until it has really happened ---------------------------------------------------------------- */
const Q = { gen: null, wait: null };
const until = f => ({ f });
const handAt = () => { const D = DM; return hyp(D.hand.x - D.handT.x, D.hand.y - D.handT.y, D.hand.z - D.handT.z) < 1e-4; };
function* wait(s) { let t = 0; yield until(dt => (t += dt) >= s); }
function* hand(p, v) { const D = DM; D.stow = false; D.handT.set(p.x, p.y, p.z); D.v = v || 1.25; yield until(handAt); }
function* handStow() { DM.stow = true; DM.v = 1.4; yield until(() => { const D = DM; return hyp(D.hand.x - D.handT.x, D.hand.y - D.handT.y, D.hand.z - D.handT.z) < .02; }); }
function* headTo(q) { const D = DM; D.hqT.copy(q); yield until(() => D.hq.angleTo(D.hqT) < 1e-4); D.hq.copy(D.hqT); }
function* yawTo(a) { yield* headTo(yawQ(a)); }
function* walk(x, z, yaw) { yield* handStow(); CRAB.go = true; CRAB.tx = x; CRAB.tz = z; CRAB.tyaw = yaw === undefined ? CRAB.yaw : yaw; yield until(() => !CRAB.go); }
function* walkTo(st) { if (hyp(CRAB.x - st[0], CRAB.z - st[1]) < .05 && Math.abs(wrap(CRAB.yaw - st[2])) < .02) return; yield* walk(st[0], st[1], st[2]); }
const hangQ = () => yawQ(CRAB.yaw);

/* ---- tools: under the shell (a tool change is: the shell opens, the hand puts one tool in its bay and takes the other, the shell shuts) ---- */
function* putInBay(k, isSup) { const b = bayW(k); yield* headTo(hangQ()); yield* hand({ x: b.x, y: b.y + .38, z: b.z }); yield* hand({ x: b.x, y: b.y + (isSup ? GRIP : 0), z: b.z }, .5);
  if (isSup) { yield* releaseHeld(); SUP[k].at = 'shell'; } else { TL[k].at = 'shell'; DM.tool = null; } yield* hand({ x: b.x, y: b.y + .38, z: b.z }, .7); }
function* takeFromBay(k) { const b = bayW(k); yield* headTo(hangQ()); yield* hand({ x: b.x, y: b.y + .38, z: b.z }); yield* hand({ x: b.x, y: b.y, z: b.z }, .5); TL[k].at = 'hand'; DM.tool = k; yield* wait(.15); yield* hand({ x: b.x, y: b.y + .38, z: b.z }, .7); }
function* changeTool(kind) {
  const D = DM; if (D.tool === kind) return; const sides = new Set(); if (D.tool) sides.add(BAY[D.tool][0]); if (kind) sides.add(BAY[kind][0]);
  for (const s of sides) yield* shell(s, true);
  if (D.tool) yield* putInBay(D.tool); if (kind) yield* takeFromBay(kind);
  for (const s of sides) yield* shell(s, false); yield* handStow();
}

/* ---- holding: the jaws close on a piece; it is then rigid in the head until they open ---- */
function* grasp(P, wp, wq, W) {   /* the grip comes down over a piece lying at (wp, wq): the head turned to the piece's yaw, the jaws open to its width W */
  const D = DM, e = new T.Euler().setFromQuaternion(wq, 'YXZ'), hq = yawQ(e.y); D.jawW = W; D.jawT = 1; yield* headTo(hq);
  yield* hand({ x: wp.x, y: wp.y + GRIP + .32, z: wp.z }); yield* hand({ x: wp.x, y: wp.y + GRIP, z: wp.z }, .5);
  D.jawT = 0; yield until(() => D.jaw <= 0); D.held = P; if (P.root) { const hm = new T.Matrix4().compose(new T.Vector3(wp.x, wp.y + GRIP, wp.z), hq, new T.Vector3(1, 1, 1)), pm = new T.Matrix4().compose(P.root.position, P.root.quaternion, new T.Vector3(1, 1, 1)); D.rel = hm.invert().multiply(pm); }
  if (P.root) fromCargo(P.root); yield* wait(.2);
}
function* releaseHeld() { const D = DM; yield* wait(.2); D.jawT = 1; yield until(() => D.jaw >= 1); const P = D.held; D.held = null; D.rel = null; yield* wait(.1); return P; }
/* the head pose that puts the held piece at (p, q) */
function headFor(p, q) { const D = DM, rel = D.rel, rp = new T.Vector3(), rq = new T.Quaternion(), rs = new T.Vector3(); rel.decompose(rp, rq, rs); const hq = q.clone().multiply(rq.clone().invert()), w = p.clone().sub(rp.clone().applyQuaternion(hq)); return { w, hq }; }
/* carry the held piece high, turn it, bring it over its place, lower it */
function* placeAt(p, q, opt) {
  const D = DM, o = opt || {}, H0 = headFor(p, q), lift = o.lift || .5, hover = Math.max(o.hover || 1.4, H0.w.y + lift);
  yield* hand({ x: D.hand.x, y: Math.max(D.hand.y, hover), z: D.hand.z }, .9);
  if (o.below !== undefined && CRAB.grp) {   /* a long piece turned in the hand (a post stood upright): it turns while lifted so high that its lowest end, turned, is 8 cm over the head lamp */
    const G = W3.grp; G.updateMatrixWorld(true); const lt = G.worldToLocal(CRAB.grp.localToWorld(new T.Vector3(-.017, 1.106, .457))), ty = lt.y + .08 + o.below;
    if (D.hand.y < ty) yield* hand({ x: D.hand.x, y: ty, z: D.hand.z }, .8); D.hqT.copy(H0.hq); yield until(() => D.hq.angleTo(D.hqT) < 1e-4); D.hq.copy(D.hqT); }
  D.hqT.copy(H0.hq);
  const dir = o.from ? o.from : new T.Vector3(0, 1, 0), pre = H0.w.clone().addScaledVector(dir, o.from ? .25 : 0);
  yield* hand({ x: pre.x, y: Math.max(hover, pre.y + (o.from ? 0 : lift)), z: pre.z }, 1.1); yield until(() => D.hq.angleTo(D.hqT) < 1e-4); D.hq.copy(D.hqT);
  if (o.from) yield* hand(pre, .7); else yield* hand({ x: H0.w.x, y: H0.w.y + .06, z: H0.w.z }, .8);
  yield* hand(H0.w, .3);
}
/* old style, for the top's pieces (blueprint A): lying, turned only about y */
function* takePiece(P, c, yaw, lift) { const q = yawQ(yaw); yield* grasp(P, new T.Vector3(c.x, c.y, c.z), q, P.W); yield* hand({ x: c.x, y: c.y + GRIP + (lift || .45), z: c.z }, .8); }
function* carryTo(P, c, yaw, hover) { yield* placeAt(new T.Vector3(c.x, c.y, c.z), yawQ(yaw), { hover: hover || 1.5 }); }
function* letGo() { yield* releaseHeld(); }

const STEPS = ['',
  'The crab puts its small tools under its shell.', 'At the camp saw the crab cuts the frame. It screws a steel foot to each post.', 'The crab and the collector go to the bench site.',
  'The crab probes the ground. It marks the four leg centres.',
  'The crab digs the front left hole. It lays and tamps gravel.', 'The crab stands the front left post in the jig.', 'The crab packs sand back round the post.',
  'The crab digs the back left hole. It lays and tamps gravel.', 'The crab stands the back left post in the jig.', 'The crab packs sand back round the post.',
  'The crab digs the front right hole. It lays and tamps gravel.', 'The crab stands the front right post in the jig.', 'The crab packs sand back round the post.',
  'The crab digs the back right hole. It lays and tamps gravel.', 'The crab stands the back right post in the jig.', 'The crab packs sand back round the post.',
  'The crab fixes the front rail. Four screws.', 'The crab fixes the back rail. Four screws.', 'The crab fixes the left rail. Four screws.', 'The crab fixes the right rail. Four screws.',
  'The crab fixes the front brace. Four screws.', 'The crab fixes the side brace. Four screws.', 'The crab probes each leg top. All four are level.',
  'The crab checks the four leg tops for the top.', 'At the camp saw the crab cuts the top. The collector brings it.', 'The crab lowers the left batten on its two legs.', 'The crab drives two screws into the left batten.', 'The crab lowers the right batten on its two legs.', 'The crab drives two screws into the right batten.',
  'The crab lowers the front board on the battens.', 'The crab drives two screws into the front board.', 'The crab lowers the middle board on the battens.', 'The crab drives two screws into the middle board.', 'The crab lowers the back board on the battens.', 'The crab drives two screws into the back board.'];
function* doStep(n, body, view, warp) {   /* n: 1..35 on the card; 1..23 are the frame model's, 24..35 the top model's steps 1..12 */
  V.stepNo = n; V.say = 'Step ' + n + ' of ' + V.nSteps + ': ' + STEPS[n]; V.warp = warp || 1; if (view) aim(view, true);
  let did = false; const commit = () => { if (did) return; did = true; const fr = n <= NF, r = fr ? MF.step(FST, n) : M.step(ST, n - NF);
    V.log.push({ n, ok: r.ok, t: +V.t.toFixed(1), frame: MF.installed(FST).length, top: M.installed(ST).length });
    if (!r.ok) { V.refusal = r; V.say = 'The crab stopped. ' + r.why; Q.gen = null; } };
  yield* body(commit); commit(); V.warp = 1;
}

/* ---- frame step 1: the tools from the camp bench into the shell ---- */
function* loadTools(commit) {
  for (const w of L3.CBVIA || []) yield* walk(w.x, w.z); yield* walk(L3.CBAPP[0], L3.CBAPP[1]); yield* walkTo(L3.CB);   /* from its parking place in the work area, round what stands in the way, to the old camp bench by the hut */
  const order = ['probe', 'grip', 'driver', 'scoop', 'tamper'];
  for (let i = 0; i < order.length; i++) { const k = order[i]; if (i >= 2) V.warp = 3; const b = benchSpot(k);
    yield* headTo(yawQ(V.cbYaw)); yield* hand({ x: b.x, y: b.y + .3, z: b.z }); yield* hand(b, .5); TL[k].at = 'hand'; DM.tool = k; yield* wait(.15); yield* hand({ x: b.x, y: b.y + .3, z: b.z }, .7);
    yield* shell(BAY[k][0], true); yield* putInBay(k); yield* shell(BAY[k][0], false); }
  /* the two ledges: the grip comes out, takes each one from the bench into the left shell, and goes back */
  yield* changeTool('grip');
  for (const k of SUPS) { const b = benchSpot(k), S = SUP[k]; yield* grasp(S, new T.Vector3(b.x, b.y, b.z), yawQ(V.cbYaw), S.W); S.at = 'grip'; yield* hand({ x: b.x, y: Math.max(b.y + GRIP + .3, bayW(k).y + GRIP + .6), z: b.z }, .8); yield* shell('l', true); yield* putInBay(k, true);   /* (lifted over the shell first: the old bench's top need not be level with the bays) */ yield* shell('l', false); }
  yield* handStow(); yield* walk(L3.CBAPP[0], L3.CBAPP[1]); for (const w of (L3.CBVIA || []).slice().reverse()) yield* walk(w.x, w.z);   /* and back out to the open work area the way it came */
  commit();
}
/* ---- the saw (as before) ---- */
function* sawPass(T0) {
  const arm = FIX.sawArm, car = FIX.sawCar, SW = L3.SAW; let t = 0; T0 = T0 || 2.6;
  yield until(dt => { t += dt; arm.rotation.y = toward(arm.rotation.y, 0, 2.5 * dt); return arm.rotation.y === 0; });
  const armLen = SW.x - SW.post; car.position.set(armLen, .07, 0);
  t = 0; yield until(dt => { t += dt; const f = Math.min(1, t / T0), stroke = Math.sin(t * 9) * .17; car.position.x = armLen + stroke; car.position.y = .07 - f * .06; return f >= 1; });
  yield* wait(.15);
}
const SAWLEN = () => L3.SAW.x - L3.SAW.post;
function* sawBack() { const arm = FIX.sawArm, car = FIX.sawCar; yield until(dt => { car.position.y = toward(car.position.y, .07, .5 * dt); car.position.x = toward(car.position.x, SAWLEN(), .5 * dt); return car.position.y >= .07 - 1e-6; }); yield until(dt => { arm.rotation.y = toward(arm.rotation.y, PI / 2, 2.5 * dt); return arm.rotation.y === PI / 2; }); }
const BEDYAW = -PI / 2;
function bedC(S, e0z) { return { x: L3.SAW.x, y: V.bedTop + S.T / 2, z: e0z + S.L / 2 }; }
function* layOnBed(S, e0z) { yield* carryTo(S, bedC(S, e0z), BEDYAW, 1.3); yield* wait(.2); yield* letGo(); S.state = 'bed'; S.root.position.set(L3.SAW.x, V.bedTop + S.T / 2, e0z + S.L / 2); S.root.quaternion.copy(yawQ(BEDYAW)); yield* hand({ x: L3.SAW.x, y: V.bedTop + S.T + GRIP + .6, z: e0z + S.L / 2 }, .9); }
/* where a cut piece rides on the collector's bed (collector frame: x across, y up, z along); a post lies with its front face up, feet at alternate ends */
const SLOT = { rail_front: [-.36, 0], rail_rear: [-.12, 0], rail_left: [.12, 0], rail_right: [.36, 0], existing_Lfront: [-.3, .038, 0], existing_Lrear: [-.1, .038, 1], existing_Rfront: [.1, .038, 0], existing_Rrear: [.3, .038, 1],
  brace_front: [-.2, .146], brace_right: [.2, .146], board1: [-.24, 0], board2: [0, 0], board3: [.24, 0], batL: [-.15, .038], batR: [.15, .038] };
const postLie = () => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -PI / 2);
function slotPose(id) {   /* the world pose of a piece's place on the bed (the collector where it stands now) */
  const s = SLOT[id], P = PCS[id], post = /^existing_/.test(id), vert = post ? P.W : P.T, lp = new T.Vector3(s[0], CB.BY + s[1] + vert / 2, -.1 + (post ? (s[2] ? -.08 : .08) : 0));
  const lq = yawQ(-PI / 2 + (s[2] ? PI : 0)); if (post) lq.multiply(postLie()); return { p: colW(lp), q: colQ().clone().multiply(lq) };
}
function offSlot(len, T_) { const O = L3.OFFS; if (len < .2 && T_ < .05) return { x: L3.SCRAP[0], y: V.scrapY + (V.scrapH = (V.scrapH || 0) + T_) - T_ / 2, z: O.z, yaw: 0 }; V.offH = (V.offH || 0) + T_; return { x: O.x, y: V.offY + V.offH - T_ / 2, z: O.z, yaw: 0 }; }
function* toBed(P) { const sl = slotPose(P.id); yield* placeAt(sl.p, sl.q, { hover: 1.6 }); yield* wait(.15); yield* releaseHeld(); P.state = 'staged'; P.root.position.copy(sl.p); P.root.quaternion.copy(sl.q); toCargo(P.root, sl.p, sl.q); yield* hand({ x: DM.hand.x, y: DM.hand.y + .45, z: DM.hand.z }, .9); }
function* sawRow(S, cutPlace) {
  const row = S.row, SW = L3.SAW, first = row.ordered_crosscuts[0];
  yield* takePiece(S, { x: S.root.position.x, y: S.root.position.y, z: S.root.position.z }, new T.Euler().setFromQuaternion(S.root.quaternion, 'YXZ').y, .5); S.cuts = 0;
  let e0z = SW.z - first.length; yield* layOnBed(S, e0z);
  for (let ci = 0; ci < row.ordered_crosscuts.length; ci++) {
    const cc = row.ordered_crosscuts[ci], last = ci === row.ordered_crosscuts.length - 1;
    if (ci > 0) { yield* takePiece(S, { x: SW.x, y: V.bedTop + S.T / 2, z: S.root.position.z }, BEDYAW, .4); e0z = SW.z - cc.length; yield* layOnBed(S, e0z); }
    yield* handStow(); yield* sawPass();
    const kerf = cc.kerf, Ls = S.L, rem = Ls - cc.length - kerf, e0 = S.root.position.z - Ls / 2, P = PC[cc.piece];
    const o = mkTimber(cc.piece, cc.length, S.W, S.T, S.kind, ci > 0, true); o.root.position.set(SW.x, V.bedTop + S.T / 2, e0 + cc.length / 2); o.root.quaternion.copy(yawQ(BEDYAW)); if (/^existing_/.test(cc.piece)) o.root.quaternion.multiply(postLie()); W3.grp.add(o.root); Object.assign(P, { root: o.root, mesh: o.mesh, state: 'bed', o });
    setLen(S, rem, true, S.fr); S.root.position.z = e0 + cc.length + kerf + rem / 2; { const q = prevPos.get(S.root); if (q) { q.x = S.root.position.x; q.y = S.root.position.y; q.z = S.root.position.z; } }
    yield* sawBack();
    yield* takePiece(P, { x: SW.x, y: V.bedTop + P.T / 2, z: e0 + cc.length / 2 }, BEDYAW, .5); yield* cutPlace(P);
    if (last && rem > 0.001) { const osl = offSlot(S.L, S.T), idx = OFF.length; yield* takePiece(S, { x: SW.x, y: V.bedTop + S.T / 2, z: S.root.position.z }, BEDYAW, .5); yield* carryTo(S, osl, osl.yaw, 1.3); yield* wait(.2); yield* letGo();
      S.state = 'offcut'; S.root.position.set(osl.x, osl.y, osl.z); S.root.quaternion.copy(yawQ(osl.yaw)); S.name = 'offcut ' + (idx + 1); S.plan = /^(post_|board_|strip_|key_|brace_)/.test(S.sid) ? 'A0' : 'A'; OFF.push(S); yield* hand({ x: osl.x, y: osl.y + GRIP + .6, z: osl.z }, .9); } }
}
/* the rip: the brace board is laid on the saw, one long pass, two strips (they are then cut like the rest) */
function* ripRow(S) {
  const SW = L3.SAW, row = S.row; yield* takePiece(S, { x: S.root.position.x, y: S.root.position.y, z: S.root.position.z }, new T.Euler().setFromQuaternion(S.root.quaternion, 'YXZ').y, .5);
  yield* layOnBed(S, SW.z - 1.2); yield* handStow(); yield* sawPass(5.5);
  const z0 = S.root.position.z, outs = row.outputs, kerf = row.rip_kerf_m; let k = 0;
  for (const sid of Object.keys(outs)) { const d = outs[sid], o = mkTimber(sid, d[0], d[1], d[2], 'pine', false, false); o.root.position.set(SW.x + (k ? 1 : -1) * (d[1] + kerf) / 2, V.bedTop + d[2] / 2, z0); o.root.quaternion.copy(yawQ(BEDYAW)); W3.grp.add(o.root);
    o.row = V.frows.find(r => r.stock_id === sid); o.sid = sid; o.state = 'bed'; STOCK[sid] = o; k++; }
  S.state = 'ripped'; S.root.visible = false; S.root.parent && S.root.parent.remove(S.root); S.L = 0;
  yield* sawBack();
}
/* the crossbar on its post's foot (the post lies on the bed, front face up): the grip lays it, then the driver drives its two screws down */
function* keyToPost(P) { const post = 'existing_' + P.id.slice(4); attach(post, P.id); const r = attPose(post, P.id); yield* placeAt(r.p, r.q, { hover: 1.6 }); yield* wait(.1); yield* releaseHeld(); P.state = 'staged'; P.att = true; P.root.position.copy(r.p); P.root.quaternion.copy(r.q); yield* hand({ x: DM.hand.x, y: DM.hand.y + .4, z: DM.hand.z }, .9); }
function holeW(i) { const h = V.holes[i]; return colW(new T.Vector3(h.x, h.y, h.z)); }
/* a frame screw from the block into the socket, then into its place (dn: the drive, the screw's own x) */
function* screwFromBlock(S) { const D = DM, h = holeW(S.hole), e = .09, top0 = h.y + S.L - .014; yield* headTo(hangQ()); yield* hand({ x: h.x, y: top0 + .004 + Q_BASE + e + .3, z: h.z }); D.quillT = e; yield until(() => D.quill === e); yield* hand({ x: h.x, y: top0 + .004 + Q_BASE + e, z: h.z }, .4);
  fromCargo(S.root); S.state = 'driver'; D.screw = S; yield* wait(.2); yield* hand({ x: h.x, y: top0 + .004 + Q_BASE + e + .45, z: h.z }, .8); }
function* driveGen(S, fp, fq, approach) {   /* the screw in the socket goes in along its own axis to (fp, fq) */
  const D = DM, e = .09, dn = new T.Vector3(1, 0, 0).applyQuaternion(fq), headPt = fp.clone().addScaledVector(dn, -S.L / 2), start = headPt.clone().addScaledVector(dn, -S.L), hq = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), dn);
  const wAt = q => start.clone().addScaledVector(dn, -(.004 + Q_BASE + q)); yield* hand({ x: D.hand.x, y: Math.max(D.hand.y, wAt(e).y + .35), z: D.hand.z }, .9); D.hqT.copy(hq); const pre = wAt(e).addScaledVector(dn, -.3); if (approach !== false) pre.y = Math.max(pre.y, wAt(e).y + (dn.y < -.5 ? .3 : 0));
  yield* hand(pre, 1.1); yield until(() => D.hq.angleTo(D.hqT) < 1e-4); D.hq.copy(hq); yield* hand(wAt(e), .5); yield* wait(.2);
  D.spinV = 14; D.qv = S.L / 2.4; D.quillT = e + S.L; yield until(() => D.quill === D.quillT); yield* wait(.25); D.spinV = 0; D.qv = .3;
  D.screw = null; S.root.position.copy(fp); S.root.quaternion.copy(fq); S.state = 'fixed'; D.quillT = e; yield until(() => D.quill === e); yield* hand(wAt(e).addScaledVector(dn, -.3), .9);
}
function* cutFrame(commit) {
  V.warp = 5; yield* walkTo(L3.LCs); yield* changeTool('grip'); aim('saw', true);
  const toBedOrKey = function* (P) { if (/^key_/.test(P.id)) yield* keyToPost(P); else yield* toBed(P); };
  for (const row of V.frows) { const S = STOCK[row.stock_id]; if (row.operation === 'rip') yield* ripRow(S); else yield* sawRow(S, toBedOrKey); }
  yield* handStow(); yield* changeTool('driver'); V.closeC = null;
  for (const L of V.legs) for (const sid of L.screws) { const S = PC[sid]; yield* screwFromBlock(S); attach('existing_' + L.n, sid); const r = attPose('existing_' + L.n, sid); yield* driveGen(S, r.p, r.q); S.state = 'staged'; S.att = true; }
  yield* changeTool('grip'); commit();
}
/* ---- frame step 3: crab and collector to the site ---- */
function* travel(commit, toSite) {
  V.warp = 3; const C = toSite ? L3.COLSITE : L3.COLCAMP, X = toSite ? L3.COLSTANDs : L3.LCs; aim('travel', true);
  const c = Q.side = { done: false }; Q.side.gen = (function* () { yield* colAlong(toSite); c.done = true; })();
  yield* handStow(); CRAB.go = true; CRAB.tx = X[0]; CRAB.tz = X[1]; CRAB.tyaw = X[2]; let ta = 0;
  yield until(dt => { ta += dt / Math.max(1, V.warp); if (ta > 1.2) { ta = 0; aim('travel', true); } return !CRAB.go && c.done; }); Q.side = null; if (commit) commit();
}
/* ---- frame step 4: set-out ---- */
function* setOut(commit) {
  yield* changeTool('probe'); aim('site', true);
  for (let i = 0; i < 4; i++) { const L = V.legs[i]; yield* walkTo(legStand(i)); yield* hand({ x: L.x, y: .7, z: L.z }); yield* hand({ x: L.x, y: DROP.probe + .02, z: L.z }, .5); yield* hand({ x: L.x, y: DROP.probe, z: L.z }, .15); yield* wait(.35); FIX.marks[i].visible = true; yield* hand({ x: L.x, y: .8, z: L.z }, .6); }
  yield* handStow(); commit();
}
/* ---- the dirt ---- */
function setHole(i) { const d = DIRT[i], hm = FIX.holes[i], open = Math.max(0, d.dug / V.vol.A - d.gravel / V.vol.A - d.returned / V.vol.A); hm.visible = d.dug > 1e-9 && open > .004; const k = clamp(open / V.vol.depth, 0, 1), c = new T.Color(PAL.sand).lerp(new T.Color(0x140f0b), .35 + .65 * k); hm.material.color.copy(c);
  const hp = FIX.heaps[i]; hp.visible = d.heap > 1e-9; hp.scale.y = Math.max(.001, d.heap / (hp.scale.x * hp.scale.z)); }
function* scoopOut(i, vol, toHeap) {   /* one scoop: from the hole to the heap (or from the heap to the hole) */
  const L = V.legs[i], d = DIRT[i], hp = heapPos(i), D = DM; yield* headTo(hangQ());
  const src = toHeap ? { x: L.x, z: L.z, y: DROP.scoop - Math.min(V.vol.depth, d.dug / V.vol.A + vol / V.vol.A) + .05 } : { x: hp.x, z: hp.z, y: DROP.scoop + Math.max(0, d.heap / (FIX.heaps[i].scale.x * FIX.heaps[i].scale.z) - .03) };
  const dst = toHeap ? { x: hp.x, z: hp.z, y: DROP.scoop + d.heap / (FIX.heaps[i].scale.x * FIX.heaps[i].scale.z) + .12 } : { x: L.x, z: L.z, y: DROP.scoop + .12 };
  yield* hand({ x: src.x, y: Math.max(src.y, 0) + .45, z: src.z }, 1.3); yield* hand(src, .7);
  if (toHeap) { d.dug += vol; d.scoop += vol; } else { d.heap -= vol; d.scoop += vol; } D.load = 'sand'; setHole(i); yield* wait(.15);
  yield* hand({ x: src.x, y: Math.max(src.y, 0) + .45, z: src.z }, .9); yield* hand({ x: dst.x, y: dst.y + .25, z: dst.z }, 1.2); yield* hand(dst, .7);
  D.hqT.copy(hangQ().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 1.2))); yield until(() => D.hq.angleTo(D.hqT) < 1e-4);
  d.scoop -= vol; if (toHeap) d.heap += vol; else { d.returned += vol; } D.load = null; setHole(i); yield* headTo(hangQ()); yield* hand({ x: dst.x, y: dst.y + .3, z: dst.z }, .9);
}
function* tamp(x, z, n, low, tool) { const lo = low + DROP[tool || 'tamper']; yield* headTo(hangQ()); yield* hand({ x, y: lo + .3, z }); for (let k = 0; k < n; k++) { yield* hand({ x, y: lo, z }, .9); yield* wait(.08); yield* hand({ x, y: lo + .18, z }, .9); } }
function* dig(i, commit) {
  const L = V.legs[i], d = DIRT[i], N = 4; yield* changeTool('scoop'); yield* walkTo(legStand(i)); aim('leg' + i, true);
  for (let k = 0; k < N; k++) yield* scoopOut(i, V.vol.pocket / N, true);
  /* a scoop of gravel from the tub in the collector's pannier */
  yield* walkTo(L3.COLSTANDs); const tub = colW(new T.Vector3(CB.PX, CB.PY + .03 + TUB.v / (.36 * .36), -.38)); yield* headTo(hangQ()); yield* hand({ x: tub.x, y: tub.y + DROP.scoop + .4, z: tub.z }); yield* hand({ x: tub.x, y: tub.y + DROP.scoop - .03, z: tub.z }, .6);
  TUB.v -= V.vol.bed; setGravel(); DM.load = 'gravel'; DM.gravel = V.vol.bed; yield* wait(.15); yield* hand({ x: tub.x, y: tub.y + DROP.scoop + .45, z: tub.z }, .9);
  yield* walkTo(legStand(i)); yield* hand({ x: L.x, y: DROP.scoop + .5, z: L.z }); yield* hand({ x: L.x, y: DROP.scoop + .05, z: L.z }, .7);
  DM.hqT.copy(hangQ().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 1.2))); yield until(() => DM.hq.angleTo(DM.hqT) < 1e-4); DM.load = null; d.gravel += DM.gravel; DM.gravel = 0; setHole(i); yield* headTo(hangQ()); yield* hand({ x: L.x, y: DROP.scoop + .5, z: L.z }, .9);
  yield* changeTool('tamper'); yield* tamp(L.x, L.z, 3, -(V.vol.depth - V.vol.bedT));
  yield* handStow(); mkBuried(L.bed); commit();
}
/* the jig: a frame across the pocket with two collars that hold the post plumb */
function buildJig(g) { const r = group('bench_jig', g); r.add(part('bench_jig_frame', a => { for (const sz of [-1, 1]) a.box(.62, .04, .05, 0, .02, sz * .22, 'yellow'); for (const sx of [-1, 1]) a.box(.05, .04, .5, sx * .29, .02, 0, 'yellow');
  for (const sx of [-1, 1]) { a.box(.04, .5, .04, sx * .29, .27, .19, 'iron'); a.box(.04, .5, .04, sx * .29, .27, -.19, 'iron'); a.box(.04, .04, .42, sx * .29, .5, 0, 'iron'); }
  a.box(.62, .04, .04, 0, .5, -.19, 'iron'); for (const y of [.12, .44]) { a.box(.62, .03, .03, 0, y, -.08, 'steelD'); a.box(.03, .03, .16, -.065, y, 0, 'steelD'); a.box(.03, .03, .16, .065, y, 0, 'steelD'); a.box(.16, .03, .03, 0, y, .075, 'orange'); } }));
  SUP.jig = { kind: 'jig', root: r, at: 'cargo', W: .04, L: .62, T: .04, id: 'jig', sup: true }; }
const JIG_HOLD = .5;   /* the grip takes the jig by its top bar */
function* moveJig(i) {   /* from wherever it is (the collector, or the last leg) over the pocket of leg i */
  const J = SUP.jig, D = DM; let src;
  if (J.at === 'cargo') { yield* walkTo(L3.COLSTANDs); src = J.root.position.clone(); }
  else { yield* walkTo(legStand(J.leg)); src = J.root.position.clone(); }
  const bar = src.clone().add(new T.Vector3(0, JIG_HOLD, -.19).applyQuaternion(J.root.quaternion)); yield* grasp(J, bar.clone().setY(bar.y), J.root.quaternion.clone(), .04); J.at = 'grip';
  yield* hand({ x: D.hand.x, y: D.hand.y + .5, z: D.hand.z }, .8);
  if (i === null) { yield* walkTo(L3.COLSTANDs); const lp = colW(new T.Vector3(0, CB.BY + .0, -1.1)); yield* placeAt(lp, colQ().clone(), { hover: 1.8 }); yield* releaseHeld(); J.at = 'cargo'; toCargo(J.root, J.root.position, J.root.quaternion); }
  else { const L = V.legs[i]; yield* walkTo(legStand(i)); yield* placeAt(new T.Vector3(L.x, 0, L.z), yawQ(0), { hover: 1.3 }); yield* releaseHeld(); J.at = 'leg'; J.leg = i; }
  yield* hand({ x: D.hand.x, y: D.hand.y + .4, z: D.hand.z }, .8);
}
function* standPost(i, commit) {
  const L = V.legs[i], post = PC[L.id], D = DM; yield* changeTool('grip'); yield* moveJig(i);
  /* the keyed post from the bed: the grip takes it near its top end, the wrist turns it upright, it goes down through both collars until its end bears on the gravel */
  yield* walkTo(L3.COLSTANDs); const P = PCS[L.id], hold = new T.Vector3(P.L / 2 - .1, 0, 0).applyQuaternion(post.root.quaternion).add(post.root.position);
  yield* grasp(post, hold.clone().setY(post.root.position.y), post.root.quaternion.clone(), P.W); post.state = 'grip'; yield* hand({ x: D.hand.x, y: D.hand.y + .5, z: D.hand.z }, .8);
  for (const e of ATT.get(L.id) || []) PC[e.id].state = 'grip';
  yield* walkTo(legStand(i)); const f = finalM(L.id), Hf = headFor(f.p, f.q); yield* placeAt(f.p, f.q, { hover: 1.9, lift: .7, below: Hf.w.y - f.p.y + P.L / 2 }); yield* wait(.3);
  yield* releaseHeld(); placeFinal(post); for (const e of ATT.get(L.id)) { const Q2 = PC[e.id]; Q2.att = false; placeFinal(Q2); } commit();   /* the post bears on the gravel and the jaws are open: the model is told in the same instant */
  yield* hand({ x: D.hand.x + (CRAB.x - D.hand.x) * .12, y: D.hand.y + .05, z: D.hand.z + (CRAB.z - D.hand.z) * .12 }, .5); yield* hand({ x: D.hand.x, y: D.hand.y + .5, z: D.hand.z }, .8); yield* headTo(hangQ()); yield* handStow();
}
function* packFill(i, commit) {
  const L = V.legs[i], d = DIRT[i], lifts = Math.ceil(V.vol.fillT / .1 - 1e-9), per = V.vol.fill / lifts; yield* changeTool('scoop'); yield* walkTo(legStand(i));
  for (let k = 0; k < lifts; k++) { yield* scoopOut(i, per, false); d.lifts++; const lvl = -(V.vol.fillT) + d.returned / V.vol.A; yield* tamp(L.x + .1, L.z, 2, lvl + .02, 'scoop'); }
  yield* changeTool('probe'); yield* hand({ x: L.x, y: V.headZ + DROP.probe + .3, z: L.z }); yield* hand({ x: L.x, y: V.headZ + DROP.probe, z: L.z }, .15); yield* wait(.3); yield* hand({ x: L.x, y: V.headZ + DROP.probe + .3, z: L.z }, .6);
  yield* handStow(); mkBuried(L.fill); FIX.holes[i].visible = false; commit();
}
/* ---- rails and braces ---- */
const MEMBERS = ['rail_front', 'rail_rear', 'rail_left', 'rail_right', 'brace_front', 'brace_right'];
const MSTAND = { rail_front: [.9, 1.35, PI], rail_rear: [.9, -1.9, 0], rail_left: [-1.05, -.225, PI / 2], rail_right: [2.85, -.225, -PI / 2], brace_front: [.9, 1.35, PI], brace_right: [2.85, -.225, -PI / 2] };
function memberEnds(id) {   /* the two ledges under a member: one at each end, under its lowest screw, its top 35 mm below it, in the member's own plane */
  const sc = V.fscrewsOf[id].map(s => ({ id: s, m: finalM(s) })), f = finalM(id), dn = new T.Vector3(1, 0, 0).applyQuaternion(sc[0].m.q), axis = new T.Vector3(1, 0, 0).applyQuaternion(f.q), groups = {};
  for (const s of sc) { const k = Math.round(s.m.p.clone().sub(f.p).dot(axis) * 10); (groups[k] = groups[k] || []).push(s); }
  return Object.values(groups).map(g => { const lo = g.reduce((a, s) => Math.min(a, s.m.p.y), 1e9), avg = g.reduce((a, s) => a.add(s.m.p), new T.Vector3()).multiplyScalar(1 / g.length); avg.addScaledVector(dn, f.p.clone().sub(avg).dot(dn)); avg.y = lo - .035 - .02;
    return { p: avg, q: yawQ(Math.atan2(-dn.z, dn.x) + PI / 2) }; });
}
/* the member's final pose, or the same box turned half about its length when that puts the jaws on the crab's side */
function memberFinal(id, stand) { const f = finalM(id), up = new T.Vector3(0, 1, 0).applyQuaternion(f.q), toCrab = new T.Vector3(stand[0] - f.p.x, 0, stand[1] - f.p.z); if (up.dot(toCrab) < 0) f.q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PI)); return f; }
function* member(id, k, commit) {
  const st = MSTAND[id], P = PC[id], D = DM; yield* changeTool('grip');
  if (k === 0 && SUP.jig.at === 'leg') yield* moveJig(null);   /* the jig goes back on the collector first */
  yield* walkTo(st); aim('frame', true);
  const ends = memberEnds(id);
  for (let e = 0; e < 2; e++) { const S = SUP[SUPS[e]]; yield* shell('l', true); const b = bayW(SUPS[e]); yield* grasp(S, b, yawQ(CRAB.yaw), S.W); S.at = 'grip'; yield* hand({ x: b.x, y: b.y + GRIP + .35, z: b.z }, .7); yield* shell('l', false);
    yield* placeAt(ends[e].p, ends[e].q, { hover: 1.4 }); yield* releaseHeld(); S.at = 'leg'; yield* hand({ x: D.hand.x, y: D.hand.y + .4, z: D.hand.z }, .8); }
  /* the member from the bed */
  yield* walkTo(L3.COLSTANDs); const pw = P.root.position.clone(); yield* grasp(P, pw, P.root.quaternion.clone(), P.W); P.state = 'grip'; yield* hand({ x: D.hand.x, y: D.hand.y + .5, z: D.hand.z }, .8);
  yield* walkTo(st); const f = memberFinal(id, st); yield* placeAt(f.p, f.q, { hover: 1.6 }); yield* wait(.25); yield* releaseHeld(); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.state = 'ledges';
  yield* hand({ x: D.hand.x + (CRAB.x - D.hand.x) * .15, y: D.hand.y, z: D.hand.z + (CRAB.z - D.hand.z) * .15 }, .5); yield* headTo(hangQ()); yield* handStow();
  /* the driver: the first time, its magazine is filled from the block (the 24 frame screws) */
  yield* changeTool('driver');
  if (!DM.mag.length && !V.magDone) { yield* walkTo(L3.COLSTANDs); const ids = MEMBERS.flatMap(m => V.fscrewsOf[m]); const w0 = V.warp; V.warp = Math.max(w0, 4);
    for (const sid of ids) { const S = PC[sid], h = holeW(S.hole); yield* hand({ x: h.x, y: h.y + S.L + Q_BASE + .2, z: h.z }, 1.6); yield* hand({ x: h.x, y: h.y + S.L + Q_BASE + .1, z: h.z }, .8); fromCargo(S.root); S.state = 'magazine'; S.from = S.root.position.clone(); S.slide = 0; S.magi = (V.magN = (V.magN || 0) + 1) - 1; DM.mag.push(S); yield until(dt => (S.slide = Math.min(1, S.slide + dt * 4)) >= 1); }
    V.magDone = true; V.warp = w0; yield* walkTo(st); }
  for (const sid of V.fscrewsOf[id]) { const S = PC[sid], f2 = finalM(sid); DM.mag.splice(DM.mag.indexOf(S), 1); S.state = 'driver'; S.from = S.root.position.clone(); S.feed = 0; DM.screw = S; yield until(dt => (S.feed = Math.min(1, S.feed + dt * 3)) >= 1); yield* driveGen(S, f2.p, f2.q); }
  for (const sid of V.fscrewsOf[id]) PC[sid].state = 'installed'; placeFinal(P); commit();
  /* the ledges back under the shell */
  yield* changeTool('grip');
  for (let e = 0; e < 2; e++) { const S = SUP[SUPS[e]]; yield* grasp(S, S.root.position.clone(), S.root.quaternion.clone(), S.W); S.at = 'grip'; yield* hand({ x: D.hand.x, y: D.hand.y + .4, z: D.hand.z }, .8); yield* shell('l', true); yield* putInBay(SUPS[e], true); yield* shell('l', false); }
  yield* handStow();
}
/* ---- frame step 23: the probe on each leg head; the readings go to the model ---- */
function* levelCheck(commit) {
  yield* changeTool('probe'); yield* walkTo(MSTAND.rail_front); aim('frame', true);
  for (let i = 0; i < 4; i++) { const L = V.legs[i], post = PC[L.id], top = post.root.position.y + PCS[L.id].L / 2; yield* hand({ x: L.x, y: top + DROP.probe + .3, z: L.z }); yield* hand({ x: L.x, y: top + DROP.probe + .03, z: L.z }, .5); yield* hand({ x: L.x, y: top + DROP.probe, z: L.z }, .12); yield* wait(.4);
    const reading = Math.round((DM.hand.y - DROP.probe) * 1e4) / 1e4; FST.head_z_m[L.id] = reading; V.readings[L.id] = reading; FIX.headMarks[i].visible = true; yield* hand({ x: L.x, y: top + DROP.probe + .3, z: L.z }, .6); }
  yield* handStow(); commit();
}
/* ---- the top (blueprint A) ---- */
function* probeHeads(commit) {
  yield* changeTool('probe'); const hz = V.headZ, PL = DROP.probe;
  for (let i = 0; i < V.heads.length; i++) { const h = V.heads[i], x = h.x, z = -h.y; yield* hand({ x, y: hz + PL + .3, z }); yield* hand({ x, y: hz + PL + .02, z }, .5); yield* hand({ x, y: hz + PL, z }, .2); yield* wait(.3); yield* hand({ x, y: hz + PL + .3, z }, .7); }
  yield* handStow(); commit();
}
function* cutTop(commit) {
  yield* changeTool('grip'); yield* travel(null, false); V.warp = 4.8; aim('saw', true); for (const row of V.rows) yield* sawRow(STOCK[row.stock_id], toBed);
  yield* handStow(); commit(); yield* travel(null, true);
}
function* putOn(id, commit) {
  const P = PC[id], f = finalPose(id); yield* walkTo(L3.COLSTANDs); yield* grasp(P, P.root.position.clone(), P.root.quaternion.clone(), P.W); P.state = 'grip'; yield* hand({ x: DM.hand.x, y: DM.hand.y + .5, z: DM.hand.z }, .8);
  yield* walkTo(L3.Ws); yield* carryTo(P, f, f.yaw, 1.6); yield* wait(.4); yield* letGo(); placeFinal(P); commit(); yield* hand({ x: f.x, y: f.y + GRIP + .5, z: f.z }, .9);
}
function* driveScrews(host, commit) {
  yield* changeTool('driver'); const D = DM; { const hs = V.screwsOf[host].map(k => finalPose(k)); V.closeC = [hs.reduce((q, h) => q + h.x, 0) / hs.length, hs.reduce((q, h) => q + h.z, 0) / hs.length + .1]; aim('close', true); }
  for (const sid of V.screwsOf[host]) {
    const S = PC[sid], f = finalPose(sid), e = .09; yield* screwFromBlock(S);
    const surf = f.y + S.L / 2, wy = surf + S.L + .004 + Q_BASE + e;
    yield* hand({ x: f.x, y: wy + .35, z: f.z }, 1.2); yield* hand({ x: f.x, y: wy, z: f.z }, .5); yield* wait(.25);
    D.spinV = 14; D.qv = S.L / 3.4; D.quillT = e + S.L; yield until(() => D.quill === D.quillT); yield* wait(.3); D.spinV = 0; D.qv = .3;
    D.screw = null; S.root.position.set(f.x, f.y, f.z); S.root.rotation.set(0, 0, 0); S.state = 'fixed'; D.quillT = e; yield until(() => D.quill === e); yield* hand({ x: f.x, y: wy + .35, z: f.z }, .9);
  }
  for (const sid of V.screwsOf[host]) PC[sid].state = 'installed'; commit();
}
/* the closing step: the collector goes home, the crab unpacks its shell onto its own bench: this is the crab's workshop now */
function* workshop() {
  V.stepNo = V.nSteps + 1; V.say = 'The bench top is built. This is the crab\'s workshop now: its tools live here.'; V.workshop = true; V.warp = 2.5; aim('bench', true);
  const c = Q.side = { done: false }; Q.side.gen = (function* () { yield* colAlong(false); c.done = true; })();
  yield* walkTo(L3.Ws); yield* changeTool('grip');
  for (const k of SUPS) { const S = SUP[k], b = bayW(k), h = homeSpot(k); yield* shell('l', true); yield* grasp(S, b, yawQ(CRAB.yaw), S.W); S.at = 'grip'; yield* hand({ x: b.x, y: b.y + GRIP + .35, z: b.z }, .7); yield* shell('l', false);
    yield* placeAt(new T.Vector3(h.x, h.y, h.z), yawQ(0), { hover: 1.5 }); yield* releaseHeld(); S.at = 'home'; yield* hand({ x: DM.hand.x, y: DM.hand.y + .4, z: DM.hand.z }, .8); }
  const home = function* (k) { const h = homeSpot(k); yield* headTo(yawQ(0)); yield* hand({ x: h.x, y: h.y + .3, z: h.z }); yield* hand(h, .5); TL[k].at = 'home'; DM.tool = null; yield* wait(.15); yield* hand({ x: h.x, y: h.y + .3, z: h.z }, .7); };
  yield* home('grip');
  for (const k of TLS) { if (TL[k].at !== 'shell') continue; yield* shell(BAY[k][0], true); yield* takeFromBay(k); yield* shell(BAY[k][0], false); yield* home(k); }
  yield* handStow(); yield until(() => c.done); Q.side = null; V.warp = 1; aim('all', true);
}
function* script() {
  yield* doStep(1, loadTools, 'camp');
  yield* doStep(2, cutFrame, 'saw', 5);
  yield* doStep(3, c => travel(c, true), 'travel', 3);
  yield* doStep(4, setOut, 'site', 1.5);
  for (let i = 0; i < 4; i++) { const w = i ? 6 : 1.5, n = 5 + i * 3; yield* doStep(n, c => dig(i, c), 'leg' + i, w); yield* doStep(n + 1, c => standPost(i, c), 'leg' + i, w); yield* doStep(n + 2, c => packFill(i, c), 'leg' + i, w); }
  for (let k = 0; k < MEMBERS.length; k++) yield* doStep(17 + k, c => member(MEMBERS[k], k, c), 'frame', k ? 6 : 1.5);
  yield* doStep(23, levelCheck, 'frame', 2);
  yield* doStep(24, probeHeads, 'probe', 2.5);
  yield* doStep(25, cutTop, 'travel', 3);
  let n = 26; for (const id of V.timber) { const host = id, w = n < 30 ? 1.4 : 3; yield* doStep(n++, c => (function* () { yield* changeTool('grip'); yield* putOn(host, c); })(), 'bench', w); yield* doStep(n++, c => driveScrews(host, c), 'bench', w); }
  V.done = MF.done(FST) && M.done(ST); yield* workshop(); V.finished = true;
}

/* ---------------------------------------------------------------- stepping ---------------------------------------------------------------- */
function runGen(S, dt) { let guard = 0; while (S.gen && guard++ < 60) { if (S.wait) { if (!S.wait.f(dt)) return; S.wait = null; } let r; try { r = S.gen.next(); } catch (e) { ERR('script', e); S.gen = null; V.failed = 'the crab stopped: ' + (e && e.message); return; } if (r.done) { S.gen = null; return; } S.wait = r.value; } }
function runScript(dt) { if (Q.side && Q.side.gen) runGen(Q.side, dt); runGen(Q, dt); }
const TRACK = () => { const out = [CRAB.grp ? ['crab', CRAB.grp] : null, COL.grp ? ['collector', COL.grp] : null]; for (const k of TLS) out.push(['tool ' + k, TL[k].grp]); for (const k in SUP) out.push([k, SUP[k].root]); for (const id in PC) if (PC[id].root) out.push([id, PC[id].root]); for (const k in STOCK) if (STOCK[k].root.parent) out.push([k, STOCK[k].root]); return out.filter(Boolean); };
const prevPos = new Map();
function trackJumps() { for (const [n, o] of TRACK()) { const p = o.position, q = prevPos.get(o); if (q) { const d = hyp(p.x - q.x, p.y - q.y, p.z - q.z); if (d > V.jump) { V.jump = d; V.jumpWhat = n; } q.x = p.x; q.y = p.y; q.z = p.z; } else prevPos.set(o, { x: p.x, y: p.y, z: p.z }); } }
function tick1(dt, cdt) {
  if (!V.settled && CRAB.ready) { stowPoint(DM.hand); DM.handT.copy(DM.hand); DM.hq.copy(hangQ()); DM.hqT.copy(DM.hq); V.settled = true; }
  V.t += cdt; V.ticks++; if (V.started) { runScript(dt); crabStep(dt); colStep(dt); } tickHand(dt); poseCrab(); poseCol(); poseCargo(); if (CRAB.ready) poseShells(dt); poseBoom(); poseAttached(); trackJumps();
  if (V.started && V.moveAt === null && (CRAB.walking || hyp(DM.hand.x - DM.handT.x, DM.hand.z - DM.handT.z) > 1e-3)) V.moveAt = performance.now();
}
function tick(dt) { const K = V.warp || 1, cap = K > 1 ? 1 / 60 : 1 / 30, n = Math.max(1, Math.ceil(dt * K / cap - 1e-6)); for (let i = 0; i < n; i++) tick1(dt * K / n, dt / n); }

/* ---------------------------------------------------------------- the camera ---------------------------------------------------------------- */
const box = (x0, x1, y0, y1, z0, z1) => { const o = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) o.push([x, y, z]); return o; };
const around = (x, z, r, y1) => box(x - r, x + r, 0, y1 || 1.4, z - r, z + r);
function viewSpec(view) {
  const W = L3.W, S = L3.SAW, CBp = V.cbTop || { x: 0, z: 0 }, hx = V.heads.map(h => h.x), hz = V.heads.map(h => -h.y), hx0 = Math.min(...hx), hx1 = Math.max(...hx), hz0 = Math.min(...hz), hz1 = Math.max(...hz), crab = (c, r) => box(c[0] - r, c[0] + r, 0, 1.3, c[1] - r * .9, c[1] + r * .9), cr = [CRAB.x, CRAB.z];
  const frameBox = box(hx0 - .3, hx1 + .3, 0, V.headZ + .3, hz0 - .3, hz1 + .3);
  if (view === 'all') return { A: [(hx0 + hx1) / 2, .6, (hz0 + hz1) / 2 + .6], pts: frameBox.concat(around(L3.COLSITE.x, L3.COLSITE.z, .9), crab(cr, .8)) };
  if (view === 'camp') return { A: [(CBp.x + L3.START[0]) / 2, .8, (CBp.z + L3.START[1]) / 2], pts: around(CBp.x, CBp.z, 1.1).concat(crab(L3.START, .8), around(L3.COLCAMP.x, L3.COLCAMP.z, .9)) };
  if (view === 'saw') return { A: [S.x + .6, V.bedTop + .1, S.z - .2], pts: box(S.post - .3, L3.PILE.x + 1.4, 0, 1.6, L3.PILE.z - .3, L3.OFFS.z + .35).concat(around(L3.COLCAMP.x, L3.COLCAMP.z, .9)) };
  if (view === 'travel') { const c = [CRAB.x, CRAB.z], k = [COL.x, COL.z]; return { A: [(c[0] + k[0]) / 2, .6, (c[1] + k[1]) / 2], pts: crab(c, 1.6).concat(around(k[0], k[1], 1.6)) }; }
  if (view === 'site') return { A: [(hx0 + hx1) / 2, .3, (hz0 + hz1) / 2 + .3], pts: frameBox.concat(around(L3.COLSITE.x, L3.COLSITE.z, .8), crab(legStand(0), .6), crab(legStand(3), .6)) };
  if (/^leg\d/.test(view)) { const i = +view[3], L = V.legs[i], st = legStand(i); return { A: [L.x, .4, L.z + .2], pts: around(L.x, L.z, .9, 1.6).concat(crab(st, .7), around(L3.COLSTAND[0], L3.COLSTAND[1], .5)) }; }
  if (view === 'frame') return { A: [(hx0 + hx1) / 2, .55, (hz0 + hz1) / 2], pts: frameBox.concat(crab(cr, .8), around(L3.COLSTAND[0], L3.COLSTAND[1], .5)) };
  if (view === 'probe') return { A: [(hx0 + hx1) / 2, V.headZ, (hz0 + hz1) / 2], pts: frameBox.concat(crab(cr, .85)) };
  if (view === 'close') { const c = V.closeC || [1, 1], k = L3.COLSTAND; return { A: [c[0], 1.0, c[1]], pts: box(Math.min(c[0], k[0]) - .3, Math.max(c[0], k[0]) + .3, .5, 1.45, c[1] - .4, W[1] + .1).concat(crab(W, .75)) }; }
  return { A: [(hx0 + hx1) / 2, V.headZ, (hz0 + hz1) / 2 + .1], pts: frameBox.concat(around(L3.COLSTAND[0], L3.COLSTAND[1] + 1, .8), crab(W, .85)) };
}
let CAMX = null;
function camFor(view) {
  const sp = viewSpec(view), c3 = V.cam3, fovD = (c3 && c3.fov) || 30, asp = (c3 && c3.aspect) || innerWidth / Math.max(1, innerHeight), th = V.yaw - .55, phi = .95, WW = innerWidth, HH = innerHeight;
  const cam = CAMX || (CAMX = new T.PerspectiveCamera(fovD, asp, .1, 800)); cam.fov = fovD; cam.aspect = asp; cam.updateProjectionMatrix();
  const wp = l => { const w = g2w(l[0], l[2]); return new T.Vector3(w.x, (V.base || 0) + l[1], w.z); }, A = wp(sp.A), pts = sp.pts.map(wp), P = [WW * .5, HH * .445];
  const x0 = WW * .04, x1 = WW * .96, y0 = Math.max(150, HH * .17), y1 = HH - 250, dmin = 9;
  let tx = A.x, tz = A.z, dist = 14; const v = new T.Vector3(), ray = new T.Raycaster();
  const set = () => { const cp = Math.cos(phi), sn = Math.sin(phi); cam.position.set(tx + Math.sin(th) * cp * dist, sn * dist, tz + Math.cos(th) * cp * dist); cam.lookAt(tx, 0, tz); cam.updateMatrixWorld(true); };
  const px = p => { v.copy(p).project(cam); return [(v.x * .5 + .5) * WW, (-v.y * .5 + .5) * HH, v.z]; };
  const onPlane = (pix, y) => { ray.setFromCamera({ x: pix[0] / WW * 2 - 1, y: -(pix[1] / HH * 2 - 1) }, cam); const o = ray.ray.origin, d = ray.ray.direction, k = (y - o.y) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; };
  for (let it = 0; it < 28; it++) {
    set(); const a = px(A); let up = 0, dn = 0, lf = 0, rt = 0; for (const p of pts) { const q = px(p); up = Math.max(up, a[1] - q[1]); dn = Math.max(dn, q[1] - a[1]); lf = Math.max(lf, a[0] - q[0]); rt = Math.max(rt, q[0] - a[0]); }
    P[1] = clamp((y0 + up + y1 - dn) / 2, HH * .37, HH * .54); P[0] = clamp((x0 + lf + x1 - rt) / 2, WW * .4, WW * .6);
    const g0 = onPlane(a, A.y), g1 = onPlane(P, A.y); tx += g0.x - g1.x; tz += g0.z - g1.z; set();
    let s = 0; for (const p of pts) { const q = px(p), dx = q[0] - P[0], dy = q[1] - P[1], left = (q[1] > 500 ? 272 : x0), right = (q[1] < 195 ? 640 : x1);
      s = Math.max(s, dx < 0 ? -dx / (P[0] - left) : dx / (right - P[0]), dy < 0 ? -dy / (P[1] - y0) : dy / (y1 - P[1])); }
    dist = clamp(dist * clamp(s, .7, 1.4) ** .9, dmin, 60);
  }
  return { x: tx, z: tz, dist, theta: th, phi };
}
function aim(view, auto) {
  V.view = view; if (!V.ready) return false; const g = root.__gift; if (!g || !g.focus) return false;
  try { const f = camFor(view); if (g.own) g.own('bench look'); const c = V.camArg; if (c && 'theta' in c) { c.tx = f.x; c.tz = f.z; c.dist = f.dist; c.theta = f.theta; c.phi = f.phi; } else g.focus(f.x, f.z, f.dist, f.theta, f.phi); if (!auto) { V.looks = (V.looks || 0) + 1; V.autoDone = true; } V.focusN = (V.focusN || 0) + 1; return true; } catch (e) { ERR('focus', e); return false; }
}

/* for the page test: does any part of the site (the pad, the dirt, the marks; not the robots, the pieces or the camp corner, which move or belong at camp) stand on a camp object? */
function clash() {
  const out = { n: 0, bad: [], minClear: 1e9, tops: null, distOld: null }; if (!V.ready || !SCENE || !V.sim || !W3.grp) return out;
  const sim = V.sim, pl = sim.pl, YP = sim.YP, g = W3.grp, keep = { p: g.position.clone(), r: g.rotation.y }, c = Math.cos(V.yaw), s = Math.sin(V.yaw);
  const toL = (x, z) => { const dx = x - V.ox, dz = z - V.oz; return [dx * c - dz * s, dx * s + dz * c]; };
  const skip = ch => ch === CRAB.grp || ch === COL.grp || /^bench_camp|^bench_tool|^bench_sup|^bench_jig|^bench_boom/.test(ch.name) || Object.values(PC).some(p => p.root === ch) || Object.values(STOCK).some(p => p.root === ch) || OFF.some(o => o.root === ch);
  g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true); const boxes = []; for (const ch of g.children) { if (skip(ch)) continue; const bb = new T.Box3().setFromObject(ch); if (!bb.isEmpty()) boxes.push([ch.name || 'part', bb]); }
  /* and the work area the crab and the collector use at the site (their stands, the collector's place) */
  for (const st of [L3.COLSITE, ...Object.values(MSTAND).map(a => ({ x: a[0], z: a[1] })), ...[0, 1, 2, 3].map(i => { const a = legStand(i); return { x: a[0], z: a[1] }; })]) boxes.push(['work area', new T.Box3(new T.Vector3(st.x - .6, 0, st.z - .6), new T.Vector3(st.x + .6, 1, st.z + .6))]);
  g.position.copy(keep.p); g.rotation.y = keep.r; g.updateMatrixWorld(true);
  const circ = [['camp bench', YP.bench.x, YP.bench.z, 1.15]]; for (const p of pl.pieces || []) circ.push(['kit ' + p.kind, p.x, p.z, p.fr || p.padR || 1.5]); for (const w of pl.work || []) circ.push(['work site', w.x, w.z, 1.5]); for (const q of pl.clearAll || []) if (q.corridor) circ.push(['robot lane', q.x, q.z, q.r || 1]);
  const own = o => { for (let p = o; p; p = p.parent) if (p === g || /^bench_/.test(p.name)) return true; return false; }, m4 = new T.Matrix4(), v = new T.Vector3(), q4 = new T.Quaternion(), s3 = new T.Vector3(), bb2 = new T.Box3();
  SCENE.updateMatrixWorld(true); SCENE.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || own(o)) return; const gg = o.geometry; if (!gg.boundingBox) gg.computeBoundingBox();
    if (o.isInstancedMesh) { const hb = gg.boundingBox.max.y - gg.boundingBox.min.y, rb = Math.max(gg.boundingBox.max.x - gg.boundingBox.min.x, gg.boundingBox.max.z - gg.boundingBox.min.z) / 2; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q4, s3); if (hb * s3.y > .5 && rb * s3.x < 9) circ.push(['scene ' + (o.name || 'instances'), v.x, v.z, Math.min(2.5, rb * s3.x * .8)]); } }
    else { bb2.copy(gg.boundingBox).applyMatrix4(o.matrixWorld); const h = bb2.max.y - bb2.min.y, r = Math.max(bb2.max.x - bb2.min.x, bb2.max.z - bb2.min.z) / 2; if (h > .5 && r < 7 && bb2.min.y > -2 && bb2.max.y < 30) circ.push(['scene ' + (o.name || (o.parent && o.parent.name) || 'mesh'), (bb2.min.x + bb2.max.x) / 2, (bb2.min.z + bb2.max.z) / 2, r * .85]); } });
  for (const [bn, bb] of boxes) for (const [cn, cx, cz, r] of circ) { const l = toL(cx, cz), dx = Math.max(bb.min.x - l[0], 0, l[0] - bb.max.x), dz = Math.max(bb.min.z - l[1], 0, l[1] - bb.max.z), cl = hyp(dx, dz) - r; out.n++; out.minClear = Math.min(out.minClear, cl); if (cl < 0) out.bad.push(bn + ' / ' + cn + ' (' + cl.toFixed(2) + ' m)'); }
  const yd = pl.yard, rc = yd.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 }, yc = Math.cos(yd.yaw), ys = Math.sin(yd.yaw);
  for (const [bn, bb] of boxes) for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const lx = bb.min.x + (bb.max.x - bb.min.x) * i / 4, lz = bb.min.z + (bb.max.z - bb.min.z) * j / 4, wx = V.ox + lx * c + lz * s, wz = V.oz - lx * s + lz * c, dx = wx - yd.x, dz = wz - yd.z, yl = dx * yc - dz * ys, yz = dx * ys + dz * yc;
    if (yl > -rc.left && yl < rc.right && yz > -rc.back && yz < rc.front) out.bad.push(bn + ' / yard rectangle'); }
  const tc = g2w(V.heads.reduce((q, h) => q + h.x, 0) / V.heads.length, -V.heads.reduce((q, h) => q + h.y, 0) / V.heads.length); out.tops = [tc.x, tc.z]; out.distOld = hyp(tc.x - YP.bench.x, tc.z - YP.bench.z); out.parts = boxes.length; out.circles = circ.length;
  return out;
}

/* ---------------------------------------------------------------- the page's words and the one green button ---------------------------------------------------------------- */
const UI = { p: null, say: null, count: null, go: null, look: null, text: '', countText: '', ready: false };
function buildUi() {
  const st = document.createElement('style'); st.textContent =
    '#bench{display:none!important}' +
    '#bn-panel{position:fixed;left:10px;right:10px;bottom:74px;z-index:12;margin:0 auto;max-width:600px;padding:10px 14px 12px;border-radius:14px;background:rgba(244,238,222,.96);color:#2b2620;font:700 17px/1.3 Georgia,serif;box-shadow:0 2px 10px rgba(0,0,0,.3);touch-action:manipulation}' +
    '#bn-say{min-height:22px}#bn-say.bad{color:#9a2d16}#bn-sub{font-weight:400;font-size:15px;margin-top:3px;color:#4a4238}#bn-count{font-weight:700;font-size:15px;margin-top:3px;color:#2b2620}' +
    '#bn-row{display:flex;gap:10px;margin-top:9px}#bn-row button{flex:1;min-height:50px;border-radius:25px;border:2px solid #2b2620;font:700 17px Georgia,serif;background:#f4eede;color:#2b2620;padding:0 12px;cursor:pointer;touch-action:manipulation}' +
    '#bn-row #bn-go{background:#2f7d3a;border-color:#1f5a28;color:#fff;flex:1.7}#bn-row button:active{transform:scale(.97)}';
  document.documentElement.appendChild(st);
  const p = document.createElement('div'); p.id = 'bn-panel'; p.innerHTML = '<div id="bn-say"></div><div id="bn-sub"></div><div id="bn-count"></div><div id="bn-row"><button id="bn-go" type="button">Build the bench</button><button id="bn-look" type="button">Look at the work</button></div>'; document.body.appendChild(p);
  /* MUSIC (preview only): Harry's own tracks, played in turn after the first tap (iPad allows sound only after a tap), fade in, mute button shows the track. */
  let song = null;
  const SONGS = [['county_file','County file'],['cheeky_plucker','Cheeky plucker'],['crossing_over','Crossing over'],['my_song_3','My Song 3'],['smokers_delight','Smokers delight'],['trapdoor_techno','Trapdoor techno'],['a_bent_ugly','A bent ugly']];
  let track = 0, btn = null, vol = 0;
  const label = () => { if (btn) btn.textContent = (song.muted ? 'Music off' : 'Music on') + ' \u00b7 ' + SONGS[track][1]; };
  const music = () => {
    if (song) return;
    try {
      song = new Audio(); song.volume = 0;
      const playIt = () => { song.src = 'music/' + SONGS[track][0] + '.m4a'; const pr = song.play(); if (pr && pr.catch) pr.catch(() => {}); label(); };
      song.addEventListener('ended', () => { track = (track + 1) % SONGS.length; playIt(); });
      playIt();
      const up = setInterval(() => { vol = Math.min(.45, vol + .03); song.volume = vol; if (vol >= .45) clearInterval(up); }, 200);
      btn = document.createElement('button'); btn.id = 'bn-mute'; btn.type = 'button';
      btn.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:60;font:600 14px system-ui;padding:8px 12px;border-radius:10px;border:1px solid #bbb;background:rgba(255,255,255,.85);max-width:60vw';
      btn.addEventListener('click', () => { song.muted = !song.muted; label(); });
      document.body.appendChild(btn); label();
    } catch (e) {}
  };
  Object.assign(UI, { p, say: p.querySelector('#bn-say'), sub: p.querySelector('#bn-sub'), count: p.querySelector('#bn-count'), go: p.querySelector('#bn-go'), look: p.querySelector('#bn-look'), ready: true });
  const stop = e => { e.stopPropagation(); }; for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click']) p.addEventListener(ev, stop);
  UI.go.addEventListener('click', () => { music(); tap(); }); UI.look.addEventListener('click', () => aim(V.view));
}
const fOffRows = () => V.frows.filter(r => r.offcut_LWT).length;
const countLine = () => ST && FST ? 'Frame ' + MF.installed(FST).length + ' of ' + FBP.pieces.length + ' in place, offcuts ' + MF.offcuts(FST).length + ' of ' + fOffRows() + '. Top ' + M.installed(ST).length + ' of ' + BP.pieces.length + ', offcuts ' + M.offcuts(ST).length + ' of ' + V.rows.length + '.' : '';
function tap() {
  V.taps++; if (!V.ready || V.started || !CRAB.ready || !COL.ready || V.failed) return false; V.started = true; V.tapAt = performance.now(); Q.gen = script(); V.say = 'Step 1 of ' + V.nSteps + ': ' + STEPS[1]; aim('camp', true); return true;
}

/* ---------------------------------------------------------------- the page's frame ---------------------------------------------------------------- */
function init() { T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); DM.hand = new T.Vector3(); DM.handT = new T.Vector3(); DM.hq = new T.Quaternion(); DM.hqT = new T.Quaternion(); }
function setup(sim, scene) {
  V.sim = sim; V.setupFrame = V.frames; const cands = chooseCamp2(sim, scene); if (!cands.length) { V.failed = 'no open, level ground for the camp work area'; return; }
  /* the camp spots in order: the first with a clear build site about 6 m from its table wins (else the one whose site is nearest to 6 m) */
  const R = CAMPREL; let cw = null, s = null, tw = null, cW = null, tries = 0;
  for (const c of cands.slice(0, 14)) { tries++; const cc = Math.cos(c.yaw), cs = Math.sin(c.yaw), f = a => ({ x: c.x + a[0] * cc + a[1] * cs, z: c.z - a[0] * cs + a[1] * cc }), t = f(R.ANCHOR);
    const extra = CAMPBOX.map(B => { const q = f([(B[1] + B[2]) / 2, (B[3] + B[4]) / 2]); return [q.x, q.z, hyp(B[2] - B[1], B[4] - B[3]) / 2 + .1, 'camp ' + B[0]]; });
    const si = chooseSite(sim, scene, { anchor: t, yaw: c.yaw, extra, occ: OCC.m, colW: f(R.COL), range: 9 }); if (!si) continue;
    if (!s || Math.abs(si.dOb - 6) < Math.abs(s.dOb - 6)) { s = si; cw = c; tw = t; cW = f; } if (Math.abs(si.dOb - 6) < 1.2) break; }
  if (!s) for (const c of cands.slice(0, 4)) { const cc = Math.cos(c.yaw), cs = Math.sin(c.yaw), f = a => ({ x: c.x + a[0] * cc + a[1] * cs, z: c.z - a[0] * cs + a[1] * cc }), t = f(R.ANCHOR);   /* none near: the nearest clear site, wider, the collector's path not required */
    const extra = CAMPBOX.map(B => { const q = f([(B[1] + B[2]) / 2, (B[3] + B[4]) / 2]); return [q.x, q.z, hyp(B[2] - B[1], B[4] - B[3]) / 2 + .1, 'camp ' + B[0]]; }); const si = chooseSite(sim, scene, { anchor: t, yaw: c.yaw, extra, occ: OCC.m, range: 20 }); if (si && (!s || Math.abs(si.dOb - 6) < Math.abs(s.dOb - 6))) { s = si; cw = c; tw = t; V.campInfo.wide = true; } }
  if (!s) { V.failed = 'no open, level, dry ground near the camp work area'; return; }
  V.campAnchorW = tw; V.campInfo.tries = tries; V.campInfo.pick = cw;
  V.ox = s.ox; V.oz = s.oz; V.yaw = s.yaw; V.base = Math.max(s.fh, H(V.ox, V.oz)); V.site = s;
  const cp = w2g(cw.x, cw.z), at = a => [cp.x + a[0], cp.z + a[1]];
  L3.SAW = { x: cp.x, z: cp.z, post: cp.x + R.POST, bed: .75 }; { const p = at(R.PILE); L3.PILE = { x: p[0], z: p[1] }; } L3.LC = at(R.LC); L3.LCs = [L3.LC[0], L3.LC[1], PI];
  { const p = at(R.OFFS); L3.OFFS = { x: p[0], z: p[1] }; L3.SCRAP = at(R.SCRAP); } { const p = at(R.COL); L3.COLCAMP = { x: p[0], z: p[1], yaw: PI / 2 }; }
  L3.COLSTANDs = [L3.COLSTAND[0], L3.COLSTAND[1], 0]; L3.Ws = [L3.W[0], L3.W[1], PI];
  /* the old camp bench by the hut (baked into the camp's scene mesh): its top in the bench frame: its centre, its long axis (a), its front (f). The tools and ledges start on it;
     the crab starts at its parking place in the open work area, walks to the bench front (L3.CB), loads its shell there, then goes out to the saw */
  { const YP = sim.YP, yard = sim.pl.yard, ob = YP.bench, l = w2g(ob.x, ob.z), wy = yard.yaw - .38, ax = { x: Math.cos(wy), z: -Math.sin(wy) }, fz = { x: Math.sin(wy), z: Math.cos(wy) }, la = w2g(ob.x + ax.x, ob.z + ax.z), lf = w2g(ob.x + fz.x, ob.z + fz.z);
    V.cbTop = { x: l.x, z: l.z, y: H(ob.x, ob.z) - V.base + .965, ax: la.x - l.x, az: la.z - l.z, fx: lf.x - l.x, fz: lf.z - l.z }; V.cbYaw = wy - V.yaw;
    const toO = Math.atan2(cp.x - l.x, cp.z - l.z), fs = (lf.x - l.x) * Math.sin(toO) + (lf.z - l.z) * Math.cos(toO) >= 0 ? 1 : -1; const sx = l.x + (lf.x - l.x) * fs * 1.45, sz = l.z + (lf.z - l.z) * fs * 1.45;
    V.cbTop.fx *= fs; V.cbTop.fz *= fs; L3.CB = [sx, sz, Math.atan2(l.x - sx, l.z - sz)]; 
    const st = at(R.START); L3.START = [st[0], st[1], PI]; { const an = at(R.ANCHOR); V.campAnchor = { x: an[0], z: an[1] }; }
    /* the crab's approach to the bench: straight out from its front, the first point 0.3 m clear of the scene (the bench stands in the hut's corner) */
    L3.CBAPP = null; for (let d = 2.6; d <= 9.01 && !L3.CBAPP; d += .2) { const q = [l.x + (lf.x - l.x) * fs * d, l.z + (lf.z - l.z) * fs * d], w = g2w(q[0], q[1]); if (OCC.m && occClear(OCC.m, [g2w(q[0] - .6, q[1] - .6), g2w(q[0] + .6, q[1] + .6)], 1)[0] >= .3) L3.CBAPP = q; } if (!L3.CBAPP) L3.CBAPP = [l.x + (lf.x - l.x) * fs * 2.6, l.z + (lf.z - l.z) * fs * 2.6]; }
  colRoute();
  const g = W3.grp = group('bench_world', null); g.position.set(V.ox, V.base, V.oz); g.rotation.y = V.yaw;
  buildPad(g); buildSaw(g); buildPile(g); buildOffs(g); buildTools(g); buildBoom(g); buildJig(g);
  COL.x = L3.COLCAMP.x; COL.z = L3.COLCAMP.z; COL.yaw = PI / 2; COL.y = gy(COL.x, COL.z) + .02; makeHoles(); buildScrews(g);
  { const jp = colW(new T.Vector3(0, CB.BY, -1.1)); SUP.jig.root.position.copy(jp); SUP.jig.root.quaternion.copy(colQ()); toCargo(SUP.jig.root, jp, colQ().clone()); }
  TUB.v0 = TUB.v = V.vol.bed * 4;
  FIX.sawArm.rotation.y = PI / 2; DM.hand.set(L3.START[0], 1.2, L3.START[1]); DM.handT.copy(DM.hand); loadCrab(); loadCollector();
  V.say = 'The robots will build a bench here from bare ground: the frame, its four feet, then the top. The tools lie on the camp bench.';
  buildUi(); root.LI_BENCH.on = true; V.ready = true; V.t = 0;
}
function hideCrewCrab(rt, sim) { try { sim.robots.forEach((r, i) => { if (r.kind !== 'crab') return; const n = rt.node(i); if (n && n.visible) { n.visible = false; V.hid++; } }); } catch (e) { ERR('hide', e); } }
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) init(); SCENE = scene || SCENE; V.cam3 = camera3 || V.cam3; V.camArg = cam || V.camArg; V.frames++;
    if (root.LI_DEVSTART) root.LI_DEVSTART.mendCrew(sim);
    if (!M || !MF) { loadModel('a', 'bench/bench_model.js', 'LI_BENCH_BP_TEXT', '/bench'); loadModel('f', 'frame/frame_model.js', 'LI_FRAME_BP_TEXT', '/frame'); if (!pollModels()) return; readBlueprints(); }
    if (!V.ready) { if (V.failed || !SCENE) return; { let nm = 0; SCENE.traverse(o => { if (o.isMesh) nm++; }); if (nm !== V.nMesh) { V.nMesh = nm; V.stillN = 0; } else V.stillN = (V.stillN || 0) + 1; if (V.stillN < 8) return; }   /* g-bench-5: the camp is laid out once the scene has stopped growing (the dress is built over the first frames) */
      try { setup(sim, SCENE); } catch (e) { V.failed = 'set-up: ' + (e && e.message); ERR('setup', e); } if (!V.ready) return; }
    if (W3.grp && SCENE) { let o = W3.grp; while (o.parent) o = o.parent; if (o !== SCENE) { SCENE.add(W3.grp); V.rebuilds++; } }
    hideCrewCrab(rt, sim);
    if (dt > 0) { const full = Math.min(.1, dt) * RATE; tick(full); } else tick(0);
    uiFrame(rt);
    if (!V.autoDone && !V.started && V.cam3 && V.frames > 20) { const now = performance.now(); V.lookT = V.lookT || now; if (now - V.lookT > 900) { V.lookT = now; if (aim('camp', true)) { V.autoLook = (V.autoLook || 0) + 1; if (V.autoLook >= 5) V.autoDone = true; } } }
  } catch (e) { ERR('frame', e); }
}
function uiFrame() {
  if (!UI.ready) return; let card = false; try { card = !!(root.__gift && root.__gift.card && root.__gift.card()); } catch (e) { card = false; } UI.p.style.display = card ? 'none' : '';
  const say = V.failed ? 'No bench yet: ' + V.failed + '.' : V.say; if (say !== UI.text) { UI.text = say; UI.say.textContent = say; UI.say.className = V.failed || V.refusal ? 'bad' : ''; }
  const c = countLine(); if (c !== UI.countText) { UI.countText = c; UI.count.textContent = c; }
  UI.go.style.display = V.started || V.failed ? 'none' : ''; UI.go.disabled = !CRAB.ready || !COL.ready;
}
window.addEventListener('pointerdown', e => { if (e.target && e.target.tagName === 'CANVAS') V.autoDone = true; }, true);
{ const prev = root.LI_ROAD && root.LI_ROAD.frame ? root.LI_ROAD : null; root.LI_ROAD = Object.assign({}, prev || { on: false }, { frame: (dt, scene, camera3, cam) => { if (prev) prev.frame(dt, scene, camera3, cam); frame(dt, scene, camera3, cam); }, benchShim: true }); }

/* ---------------------------------------------------------------- for the page test and the captures ---------------------------------------------------------------- */
const arr = v => [v.x, v.y, v.z];
function pieceReport(id) {
  const P = PC[id], out = { id, state: P.state, has: !!P.root, vis: false, inScene: false, centre: null, dims: null, pos: null };
  if (P.root) { let o = P.root; out.vis = true; out.inScene = false; for (let p = o; p; p = p.parent) { if (!p.visible) out.vis = false; if (p === SCENE) out.inScene = true; }
    W3.grp.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(P.root), c = bb.getCenter(new T.Vector3()); const l = W3.grp.worldToLocal(c.clone()), l0 = W3.grp.worldToLocal(bb.min.clone()), l1 = W3.grp.worldToLocal(bb.max.clone());
    out.centre = [l.x, -l.z, l.y]; out.dims = [Math.abs(l1.x - l0.x), Math.abs(l1.z - l0.z), Math.abs(l1.y - l0.y)]; out.pos = arr(P.root.position); }
  return out;
}
const BODY = ['chassis', 'shell_l', 'shell_r', 'head', 'lamp', 'lamp_dome', 'hopper'];
function armInfo() {
  const o = { gaps: {}, maxGap: 0, hold: null, holdWhat: null, body: 0, bodyWhat: null }; if (!CRAB.grp || !BOOM.l1 || !BOOM.mount) return o;
  W3.grp.updateMatrixWorld(true); const G = W3.grp, Lp = (m, x, y, z) => G.worldToLocal(m.localToWorld(new T.Vector3(x, y, z))), u = BOOM, D = DM;
  const gap = (k, a, b) => { const d = a.distanceTo(b); o.gaps[k] = d; o.maxGap = Math.max(o.maxGap, d); };
  gap('mount', Lp(u.mount, u.mount.userData.x, u.mount.userData.top, u.mount.userData.z), Lp(u.base, 0, -.11, 0)); gap('shoulder', Lp(u.base, 0, 0, 0), Lp(u.l1, 0, 0, 0)); gap('l1_elbow', Lp(u.l1, 0, 0, 1), Lp(u.el, 0, 0, 0));
  gap('elbow_l2', Lp(u.el, 0, 0, 0), Lp(u.l2, 0, 0, 0)); gap('l2_wrist', Lp(u.l2, 0, 0, 1), Lp(u.wr, 0, 0, 0)); if (D.tool) gap('wrist_head', Lp(u.wr, 0, 0, 0), Lp(TL[D.tool].grp, 0, 0, 0));
  const boxOf = r => { const bb = new T.Box3(), inv = new T.Matrix4(); r.updateMatrixWorld(true); inv.copy(r.matrixWorld).invert(); r.traverse(m => { if (!m.isMesh) return; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); bb.union(b); }); return bb; };
  const distTo = (r, pw) => { const bb = boxOf(r), q = r.worldToLocal(pw.clone()); return bb.distanceToPoint(q); };
  const held = D.held && D.held.root ? D.held : null;
  if (held && D.tool === 'grip' && D.jaw <= .01) { const pts = TL.grip.grp.userData.jaws.map(j => j.localToWorld(new T.Vector3(0, -.155, -j.userData.sz * JAW_T / 2))); o.hold = Math.max(...pts.map(p => distTo(held.root, p))); o.holdWhat = held.id || held.sid || held.name; }
  if (D.screw && D.tool === 'driver' && !(D.screw.feed !== undefined && D.screw.feed < 1)) {   /* (while a screw slides from the magazine into the socket it is in the feed, not yet held) */ const pw = TL.driver.grp.userData.sock.localToWorld(new T.Vector3(0, -.024, 0)); o.hold = distTo(D.screw.root, pw); o.holdWhat = D.screw.id; }
  if (held) { const hb = boxOf(held.root), cb = []; CRAB.model.traverse(n => { if (BODY.includes(n.name) && n.isMesh) cb.push([n.name, n]); }); cb.push(['mount', u.mount]);
    const boxes = cb.map(([nm, n]) => [nm, n, boxOf(n)]);
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) for (let k = 0; k <= 2; k++) { const pl = new T.Vector3(hb.min.x + (hb.max.x - hb.min.x) * i / 4, hb.min.y + (hb.max.y - hb.min.y) * j / 2, hb.min.z + (hb.max.z - hb.min.z) * k / 2), pw = held.root.localToWorld(pl);
      for (const [nm, n, bb] of boxes) { if (held.sup && nm.startsWith('shell')) continue; /* a ledge is stowed in the hollow under its shell: the shell's box is not its body */ const q = n.worldToLocal(pw.clone()); if (bb.containsPoint(q)) { const dep = Math.min(q.x - bb.min.x, bb.max.x - q.x, q.y - bb.min.y, bb.max.y - q.y, q.z - bb.min.z, bb.max.z - q.z) * n.getWorldScale(new T.Vector3()).x; if (dep > o.body) { o.body = dep; o.bodyWhat = nm; const c = CRAB.grp.worldToLocal(pw.clone()); o.bodyAt = [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)]; o.bodyBox = [bb.min, bb.max].map(v => n.localToWorld(v.clone())).map(v => CRAB.grp.worldToLocal(v)).map(v => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]); o.bodyStep = V.stepNo + (DM.held ? " " + (DM.held.id || "") : ""); o.bodyHand = [DM.hand, DM.handT].map(v => CRAB.grp.worldToLocal(W3.grp.localToWorld(v.clone()))).map(v => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]).concat([DM.stow ? "stow" : "", CRAB.walking ? "walk" : ""]); } } } } }
  return o;
}
function drawnCount() { const n = {}; if (!SCENE) return n; SCENE.traverse(o => { if (!o.visible) return; const m = /^bench_(.+)$/.exec(o.name || ''); if (m && PC[m[1]]) { let v = true; for (let p = o; p; p = p.parent) if (!p.visible) v = false; if (v) n[m[1]] = (n[m[1]] || 0) + 1; } }); return n; }
/* the dirt, against the blueprint: per leg, sand dug = heap + in the scoop + put back; the gravel in the hole and the sand put back are the bed's and the fill's volumes once the model has them */
function dirt() { const out = { legs: [], tub: TUB.v, tub0: TUB.v0, vol: V.vol, scoopGravel: DM.gravel || 0 }; for (const L of V.legs) { const d = DIRT[L.i], hp = FIX.heaps[L.i]; out.legs.push({ n: L.n, dug: d.dug, heap: d.heap, scoop: d.scoop, returned: d.returned, gravel: d.gravel, lifts: d.lifts, heapDrawn: hp.visible ? hp.scale.x * hp.scale.y * hp.scale.z : 0, holeShown: FIX.holes[L.i].visible, bed: MF.installed(FST).includes(L.bed), post: MF.installed(FST).includes(L.id), fill: MF.installed(FST).includes(L.fill) }); } return out; }
/* where each tool and ledge is: exactly one of the camp bench, under the shell, on the wrist (a ledge may also be held by the grip, or clipped to a leg) */
function toolsWhere() { return TLS.map(k => { const t = TL[k], b = spotOf(k, t.at), onBench = t.grp.position.distanceTo(new T.Vector3(b.x, b.y, b.z)) < 1e-3, inShell = t.grp.position.distanceTo(bayW(k)) < 1e-3, onWrist = BOOM.wrist && t.grp.position.distanceTo(BOOM.wrist) < 1e-3;
  return { kind: k, at: t.at, onBench, inShell, onWrist, places: [onBench, inShell, onWrist].filter(Boolean).length, ok: (t.at === 'bench' || t.at === 'home') ? onBench : t.at === 'shell' ? inShell : t.at === 'hand' ? onWrist : false, shellOpen: CRAB.sh[BAY[k][0]] ? CRAB.sh[BAY[k][0]].t : null }; }).concat(SUPS.map(k => ({ kind: k, at: SUP[k].at, sup: true }))); }
/* everything that is inside the site's work area (the pad and a metre round it): only what the crab or the collector brought may be there */
function siteCheck() { const P = L3.PAD, inSite = p => p.x > P.x0 - 1 && p.x < P.x1 + 1 && p.z > P.z0 - 1 && p.z < P.z1 + 1, bad = [], here = [];
  const brought = new Set(['installed', 'fixed', 'grip', 'driver', 'magazine', 'ledges', 'staged']);
  for (const id in PC) { const Q2 = PC[id]; if (!Q2.root || !Q2.root.parent) continue; if (!inSite(Q2.root.position)) continue; here.push(id); const onCol = COL.cargo.has(Q2.root);   /* (g-bench-5: on the collector = brought by it, wherever it is on its drive; the camp is now on the far side of the site) */ if (!((brought.has(Q2.state) || Q2.state === 'block') && ((Q2.state !== 'staged' && Q2.state !== 'block') || onCol || Q2.att))) bad.push(id + ':' + Q2.state); }
  for (const k in STOCK) { const S = STOCK[k]; if (S.root.parent && inSite(S.root.position) && S.state !== 'grip') bad.push(k + ':stock ' + S.state); }
  for (const k of TLS) if (inSite(TL[k].grp.position) && TL[k].at === 'bench') bad.push('tool ' + k + ' on the bench at the site');
  if (inSite(COL) && !V.started) bad.push('collector'); if (inSite(CRAB) && !V.started) bad.push('crab');
  return { here: here.length, bad }; }
const WHERE = P => ({ stock: 'stock pile', pile: 'stock pile', block: 'screw block', bed: 'saw', grip: 'grip', staged: 'staged', installed: 'installed', driver: 'driver', fixed: 'installed (screw in the wood, step not finished)', offcut: 'offcut stack', magazine: 'magazine', ledges: 'on its ledges' }[P.state] || P.state);
/* g-bench-5, for the page test: the camp work area measured. Each object's real box (from its meshes' own boxes, in the bench frame); every pair of camp objects and the site
   at least 0.6 m apart; each one at least 0.6 m from every scene triangle standing over the ground (so nothing is under a roof); the collector's straight path camp to site clear */
function layoutCheck() {
  const out = { boxes: {}, pairs: [], bad: [], scene: {}, minPair: 1e9, minScene: 1e9 }; if (!V.ready || !W3.grp || !SCENE) return out;
  const g = W3.grp; g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(), v = new T.Vector3();
  const boxOf = objs => { const b = new T.Box3(); for (const o of objs) if (o) { o.updateMatrixWorld(true); o.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry) return; const gg = m.geometry; if (!gg.boundingBox) gg.computeBoundingBox(); const bb = gg.boundingBox;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld).applyMatrix4(inv); b.expandByPoint(v); } }); } return b; };
  const B = out.boxes, Bx = { 'saw station': boxOf([FIX.saw, FIX.sawArm]), 'stock pile': boxOf([FIX.pile, ...Object.values(STOCK).map(o => o.root)]), 'offcut rack': boxOf([FIX.offs]),
    'crab parking': boxOf([CRAB.grp, BOOM.base, BOOM.l1, BOOM.el, BOOM.l2, BOOM.wr]), 'collector parking': boxOf([COL.grp, SUP.jig && SUP.jig.root]), 'build site': boxOf([FIX.pad]) };
  for (const k in Bx) B[k] = [Bx[k].min.x, Bx[k].max.x, Bx[k].min.z, Bx[k].max.z].map(x => +x.toFixed(2));
  const ks = Object.keys(Bx); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { if (/saw|stock|offcut/.test(ks[i]) && /saw|stock|offcut/.test(ks[j])) continue; const a = Bx[ks[i]], b = Bx[ks[j]], dx = Math.max(a.min.x - b.max.x, 0, b.min.x - a.max.x), dz = Math.max(a.min.z - b.max.z, 0, b.min.z - a.max.z), d = hyp(dx, dz);
    out.pairs.push([ks[i], ks[j], +d.toFixed(2)]); out.minPair = Math.min(out.minPair, d); if (d < .6) out.bad.push(ks[i] + ' / ' + ks[j] + ' ' + d.toFixed(2) + ' m'); }
  const m = OCC.m = occGrid(SCENE), corners = b => [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.max.z]].map(p => g2w(p[0], p[1]));
  for (const k of ks) { const oc = occClear(m, corners(Bx[k]), 1.5); out.scene[k] = [+Math.min(oc[0], 9).toFixed(2), oc[1]]; out.minScene = Math.min(out.minScene, oc[0]); if (oc[0] < .6) out.bad.push(k + ' / scene ' + oc[1] + ' ' + oc[0].toFixed(2) + ' m'); }
  /* the collector's path: straight from its camp place to its site place, 1.3 m wide, sampled every 0.25 m */
  const Z = L3.COLSITE, rc = routeClear(m, [L3.COLCAMP, ...(L3.COLVIA || []), { x: Z.x - 1.2, z: Z.z + .2 }, Z]), pc = rc[0], pt = rc[1]; out.route = V.colRouteInfo; out.crabRoute = V.crabRouteInfo;
  out.path = [+Math.min(pc, 9).toFixed(2), pt]; out.cells = m.size; out.frames = V.frames; out.setupFrame = V.setupFrame; if (pc < .3) out.bad.push('collector path / scene ' + pt + ' ' + pc.toFixed(2) + ' m');
  const tb = V.campAnchor, tc = V.heads.reduce((q, h) => q + h.x, 0) / V.heads.length, tz = -V.heads.reduce((q, h) => q + h.y, 0) / V.heads.length; out.siteDist = +hyp(tc - tb.x, tz - tb.z).toFixed(2);
  return out;
}
function occMap() { const m = OCC.m, ob = V.sim.YP.bench, rows = []; if (!m) return ''; for (let z = -30; z <= 30; z++) { let r = ''; for (let x = -30; x <= 30; x++) { const wx = ob.x + x, wz = ob.z + z; let o = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (m.has(Math.floor(wx / OCC.c + i) + ',' + Math.floor(wz / OCC.c + j))) o++; r += x === 0 && z === 0 ? 'B' : H(wx, wz) < 1.05 ? '~' : o ? '#' : '.'; } rows.push(r); } return rows.join('\n'); }
root.__bench = { clash, armInfo, layoutCheck, occMap, drawnCount, dirt, toolsWhere, siteCheck,
  ready: () => V.ready, failed: () => V.failed, errs: () => V.errs.slice(), say: () => V.say, countLine, uiText: () => ({ say: UI.text, count: UI.countText }), stepNo: () => V.stepNo, done: () => V.done, finished: () => !!V.finished, started: () => V.started, tap, aim, view: () => V.view,
  M: () => M, MF: () => MF, bp: () => BP, fbp: () => FBP, state: () => JSON.parse(JSON.stringify(ST)), fstate: () => JSON.parse(JSON.stringify(FST)), installed: () => M.installed(ST), offcuts: () => M.offcuts(ST), audit: () => M.audit(ST), modelDone: () => M.done(ST),
  finstalled: () => MF.installed(FST), fstaged: () => MF.staged(FST), foffcuts: () => MF.offcuts(FST), faudit: () => MF.audit(FST), fdone: () => MF.done(FST), readings: () => Object.assign({}, V.readings), next: () => ST.next, fnext: () => FST.next, log: () => V.log.slice(), refusal: () => V.refusal,
  drawn: () => { const o = {}; for (const id of Object.keys(PC)) o[id] = pieceReport(id); return o; },
  where: () => { const o = {}; for (const id of Object.keys(PC)) o[id] = WHERE(PC[id]); return o; },
  drawnInstalled: () => Object.keys(PC).filter(id => PC[id].state === 'installed' && PCS[id].plan === 'A'), fdrawnInstalled: () => Object.keys(PC).filter(id => PC[id].state === 'installed' && PCS[id].plan === 'A0'),
  drawnMade: () => Object.keys(PC).filter(id => PC[id].root && !PC[id].screw), drawnPending: () => Object.keys(PC).filter(id => PC[id].state === 'fixed'),
  offcutsDrawn: () => OFF.map(o => ({ name: o.name, plan: o.plan, L: o.L, W: o.W, T: o.T, state: o.state, inScene: (() => { for (let p = o.root; p; p = p.parent) if (p === SCENE) return true; return false; })(), pos: arr(o.root.position) })),
  stock: () => Object.keys(STOCK).map(k => ({ id: k, state: STOCK[k].state, L: STOCK[k].L })),
  trailerSpot: () => ({ x: L3.COLSITE.x, z: L3.COLSITE.z, note: 'the collector\'s parking place at the site, left of the bench front; clear once it has gone home' }), workshop: () => !!V.workshop,
  site: () => ({ ox: V.ox, oz: V.oz, yaw: V.yaw, base: V.base, info: V.findInfo, site: V.site, heads: V.heads, headZ: V.headZ, topZ: V.topZ, camp: V.campInfo, cb: V.cbTop, pad: [V.padLo, V.padHi] }), world: () => W3.grp,
  crab: () => ({ x: CRAB.x, z: CRAB.z, yaw: CRAB.yaw, walking: CRAB.walking, ready: CRAB.ready, inScene: (() => { for (let p = CRAB.grp; p; p = p.parent) if (p === SCENE) return true; return false; })(), crewCrabHidden: V.hid, mixer: !!CRAB.mixer, shell: { l: CRAB.sh.l && CRAB.sh.l.t, r: CRAB.sh.r && CRAB.sh.r.t } }),
  collector: () => ({ x: COL.x, z: COL.z, yaw: COL.yaw, ready: COL.ready, cargo: COL.cargo.size }),
  hand: () => arr(DM.hand), tool: () => DM.tool, tools: () => TLS.map(k => ({ kind: k, at: TL[k].at, pos: arr(TL[k].grp.position) })), held: () => DM.held ? DM.held.id || DM.held.name : null, reachErr: () => V.reachErr, jump: () => ({ max: V.jump, what: V.jumpWhat }), resetJump: () => { V.jump = 0; V.jumpWhat = ''; },
  tapInfo: () => ({ taps: V.taps, tapAt: V.tapAt, moveAt: V.moveAt, firstMoveMs: V.tapAt && V.moveAt ? V.moveAt - V.tapAt : null }), rebuilds: () => V.rebuilds, simT: () => V.t, rate: RATE, hidden: () => V.hid, blueprintText: () => root.LI_BENCH_BP_TEXT, frameText: () => root.LI_FRAME_BP_TEXT, warp: () => V.warp,
  look: () => aim(V.view), lookInfo: () => ({ looks: V.looks || 0, focusN: V.focusN || 0, auto: V.autoLook || 0, autoDone: !!V.autoDone }),
  project: (x, z, y) => { const c = V.cam3; if (!c) return null; const w = W3.grp.localToWorld(new T.Vector3(x, y || 0, z)), v = w.project(c); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, front: v.z < 1 }; },
  panel: () => { const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, show: getComputedStyle(e).display !== 'none' && b.width > 0, fs: parseFloat(getComputedStyle(e).fontSize), text: e.textContent }; }; return { panel: r('bn-panel'), go: r('bn-go'), look: r('bn-look'), say: r('bn-say'), count: r('bn-count'), W: innerWidth, H: innerHeight }; },
  step: (dt, n) => { for (let i = 0; i < n; i++) tick(dt); return V.stepNo; },
  runTo: (f, max) => { let t = 0; for (; t < (max || 600) && !f(); t += 1 / 30) tick(1 / 30); return t; },
  report: () => { const out = { added: 0, tris: 0 }; if (!SCENE) return out; SCENE.traverse(o => { if (/^bench_/.test(o.name)) { out.added++; if (o.isMesh) { const g = o.geometry; out.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } } }); return out; }
};
root.LI_BENCH.frame = frame;
})(typeof window !== 'undefined' ? window : globalThis);
