/* THE STONE BIN, the first part of the Stone Store (The Gift, ?game=gift&level=1&store=1). Owner, 6 December: "no magic, only physical actions; every piece is accounted for".
   Rules: atlas/blueprints/B1_Stone_Bin.json (25 tracked pieces, 11 steps; each step lists what it installs; the shelf is cut and kept staged) from the parent B_Stone_Store.json. NOT changed here.
   The blueprint text is fetched byte for byte (store/bin_blueprint.js is made from the JSON by tests/store-page-test.js's check; the page reads window.LI_STORE_BP_TEXT).
   Loaded only with &game=gift&level=1&store=1 and not with &bench / &road / &garden (one loader line in islands_look.html). A DEVELOPER LINK: a fresh day, the whole crew working, no first-day hint,
   the saved game li.gift.day1 never read or written (gift_day.js PREVIEW_FRESH, dev_start.js).
   WHERE: the new crab workshop bench stands where bench_build.js puts it (the same site rules, copied: open, level, dry ground beside the camp's old bench; bench_build.js is not loaded or changed).
     Here the bench is drawn FINISHED (the frame above ground and the three-board top, from A0_Workbench_Frame.json and A_Workbench_Three_Boards.json) with the crab's small tools on it.
     The bin goes on the nearest open, level ground to that bench whose whole work area (bin, jig, dunnage, saw, the crab's and the collector's stands) keeps 0.6 m from every object's bounding box.
   WHAT THE PLAYER SEES: the crab at its workbench, the collector parked beside it loaded (stock boards, cleat blank, screw box, the four-corner jig, two dunnage bearers, the clamped camp saw, a tray of weighed stones).
     1 the crab takes probe, grip and driver from the bench into its shell bays; both drive to the bin site; the crab unloads the collector (bearers, saw, stock, screw box), probes the four corners, sets the jig.
     2 each stock row is laid on the saw bed and cut in the cutting-list order (each cut: the blade passes, the piece is lifted to the dunnage; the offcut last). The shelf goes on the dunnage and stays.
     3..6 each cleat is lifted from the dunnage into its corner of the jig. 7..10 each wall / end is lifted into place; the grip goes into its bay, the driver comes out, each screw is taken from the box and
     driven along its own axis to its blueprint place; the driver goes back, the grip comes out. 11 the crab lifts the jig back onto the dunnage and steps aside; the collector drives up and tips its tray: the stones
     slide into the bin (mass counted out of the tray and into the bin).
   HONEST (simplified): the arm is one telescoping boom from a post on the crab's back to the wrist, the tool hangs from the wrist; a held piece is rigid under the tool. The saw is a bed and a blade carriage.
     The stock, screws, jig, saw, bearers and stones start on the collector's bed (loaded at camp before the link starts). Robots drive in straight lines. Stones are one drawn heap whose volume is the tray's. */
(function (root) {
'use strict';
root.LI_STORE = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('store') !== '1' || Q0.get('road') || Q0.get('garden') || Q0.get('bench')) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, rad = d => d * PI / 180;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const RATE = clamp(Number(Q0.get('storerate') || 2.2), .25, 60), CRAB_HASH = 'bb1ec8a239', GAP = .6;
let T = null, MAT = null, SCENE = null, BP = null, ABP = null, FBP = null;
const V = { errs: [], ready: false, failed: null, t: 0, started: false, tapAt: null, moveAt: null, stepNo: 0, say: '', finished: false, frames: 0, jump: 0, jumpWhat: '', taps: 0, rebuilds: 0, view: 'workshop', hid: 0, doneSteps: 0, log: [], cuts: 0, kerf: 0 };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
const H = (x, z) => root.__li.H(x, z);

/* ------------------------------------------------ the blueprints: page axes (x right, y up, z toward the viewer) from blueprint axes (x right, y rearward, z up) ------------------------------------------------ */
const bp = c => ({ x: c[0], y: c[2], z: -c[1] });
let CM = null, CMI = null;
function bpQ(rpy) { if (!CM) { CM = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0)); CMI = CM.clone().invert(); }
  const R = new T.Matrix4().makeRotationFromEuler(new T.Euler(rad(rpy[0]), rad(rpy[1]), rad(rpy[2]), 'ZYX')); return new T.Quaternion().setFromRotationMatrix(CM.clone().multiply(R).multiply(CMI)); }
const PCS = {};   /* the bin's 25 pieces */
const BC = [1.7, 1.45];   /* the bin's centre in the blueprint (the bin's frame on the page has its origin here, at ground) */
function readBlueprints() {
  BP = JSON.parse(root.LI_STORE_BP_TEXT); ABP = JSON.parse(root.LI_BENCH_BP_TEXT); FBP = JSON.parse(root.LI_FRAME_BP_TEXT);
  for (const p of BP.pieces) PCS[p.id] = { id: p.id, kind: p.kind, L: p.LWT_m[0], W: p.LWT_m[1], T: p.LWT_m[2], c: p.centre_m.slice(), rpy: p.roll_pitch_yaw_deg.slice(), screw: p.shape === 'cylinder', mass: p.mass_kg, state: 'unmade', root: null };
  V.heads = ['F1', 'F2', 'F3', 'F4'].map(id => { const p = ABP.pieces.find(q => q.id === id); return { x: p.centre_m[0], y: p.centre_m[1] }; });
  V.nSteps = BP.steps.length;
}
/* the change of axes itself as a quaternion: a mesh built in blueprint axes is drawn in page axes under it (bpQ(rpy) = C R C^-1, so root bpQ(rpy) over mesh C gives C R) */
const axesQ = () => { bpQ([0, 0, 0]); return new T.Quaternion().setFromRotationMatrix(CM); };
const binLocal = c => ({ x: c[0] - BC[0], y: c[2], z: -(c[1] - BC[1]) });   /* a blueprint point in the bin frame (page axes) */

/* ------------------------------------------------ paints and parts ------------------------------------------------ */
const PAL = { steel: 0x8f979a, steelD: 0x5c6366, yellow: 0xd9a520, red: 0xb5442e, blue: 0x3f6f9f, green: 0x3f9a4f, dark: 0x2a2622, iron: 0x3d4144, scaffold: 0xbfa476, scaffold2: 0xa98c5f, stripe: 0x7d6a4a,
  pine: 0xe3c791, pine2: 0xd5b67a, fresh: 0xf3e2b8, endOld: 0x8c7650, leg: 0x7b5a3a, rail: 0x94744c, wood: 0x9a7b55, gravel: 0x8b8a84, gravel2: 0x6f6e69, stone: 0x8d8a82, stone2: 0x77736b, stone3: 0x9d978a, orange: 0xd9772a, blade: 0xb7c0c4 };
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
/* a board in its blueprint axes (length x, width y, thickness z), grain stripes, pale fresh-cut ends */
function woodGeo(L, W, Tk, kind) {
  const g = new T.BoxGeometry(L, W, Tk, Math.max(1, Math.round(L / .12)), 1, 1).toNonIndexed(), pos = g.attributes.position, col = new Float32Array(pos.count * 3), k = new T.Color(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), cen = new T.Vector3();
  for (let i = 0; i < pos.count; i += 3) { a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const q = hash3(Math.round(cen.x * 8), Math.round(cen.y * 40), Math.round(cen.z * 40)); let key;
    if (kind === 'steel') key = q < .5 ? 'steel' : 'steelD'; else if (Math.abs(n.x) > .9) key = 'fresh'; else if (kind === 'pine') key = q < .5 ? 'pine' : 'pine2'; else key = Math.abs(n.z) > .9 && q < .22 ? 'stripe' : q < .55 ? 'scaffold' : 'scaffold2';
    k.setHex(PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(cen.x * 13), Math.round(cen.y * 77), Math.round(cen.z * 77)) + (n.z > .5 ? .05 : n.z < -.5 ? -.12 : 0);
    for (let v = 0; v < 3; v++) { col[(i + v) * 3] = k.r * j; col[(i + v) * 3 + 1] = k.g * j; col[(i + v) * 3 + 2] = k.b * j; } }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/* a timber object: root (moves) > mesh (its blueprint axes turned so that, with an identity root, the board lies flat, length along page x) */
function mkTimber(name, L, W, Tk, kind) { const root = new T.Group(); root.name = name; const m = new T.Mesh(woodGeo(L, W, Tk, kind), MAT); m.name = name + '_m'; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  m.quaternion.copy(axesQ()); root.add(m); return { root, mesh: m, L, W, T: Tk, kind }; }
function setLen(o, L) { o.L = L; const old = o.mesh.geometry; o.mesh.geometry = woodGeo(L, o.W, o.T, o.kind); old.dispose(); }
/* a screw along its own blueprint x (the mesh is built along page x; the root takes the blueprint orientation); the head at -x */
function mkScrew(P) { const root = new T.Group(); root.name = 'store_' + P.id; const a = new Acc(), L = P.L, r = P.W / 2;
  a.cyl(r, r, L - .006, 8, .003, 0, 0, 'steel', 'x'); a.cyl(r * 1.8, r * 1.8, .006, 8, -L / 2 + .003, 0, 0, 'steelD', 'x'); for (let i = 1; i < 7; i++) a.cyl(r * 1.25, r * 1.25, .002, 8, -L / 2 + .006 + i * (L - .012) / 7, 0, 0, 'steelD', 'x');
  const m = a.mesh('store_' + P.id + '_m'); m.quaternion.copy(axesQ()); root.add(m); return root; }

/* ------------------------------------------------ the sites (bench: bench_build.js's own rules, copied; bin: open ground beside it, 0.6 m clear) ------------------------------------------------ */
const GRID = { x0: -2.2, x1: 3.5, z0: -2.6, z1: 3.1 };
function sceneBoxes(scene, skip) {   /* every standing object in the scene as a world box in plan (x0, z0, x1, z1, name); instanced meshes one box per instance */
  const out = []; if (!scene) return out; const m4 = new T.Matrix4(), bb = new T.Box3(), bb2 = new T.Box3();
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible) return; for (let p = o; p; p = p.parent) if (skip(p)) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const add = b => { const h = b.max.y - b.min.y, r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2; if (h > .12 && r < 7 && r > .01 && b.max.y > -1 && b.min.y < 40) out.push([b.min.x, b.min.z, b.max.x, b.max.z, (o.name || (o.parent && o.parent.name) || 'mesh')]); };
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); bb2.copy(g.boundingBox).applyMatrix4(m4); add(bb2); } } else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); add(bb); } }); } catch (e) { ERR('boxes', e); }
  return out;
}
function obstaclesFor(sim, scene, noShrub) {   /* as bench_build.js: circles (x, z, r, what) */
  const obs = sceneBoxes(scene, o => /^store_/.test(o.name)).map(b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.min(3, Math.max(b[2] - b[0], b[3] - b[1]) / 2 * .85), 'mesh:' + b[4]]), items = (() => { try { return root.__li.world.items(); } catch (e) { return null; } })();
  if (items) { for (const t of items.trees || []) obs.push([t[0], t[1], 1.4, 'tree']); if (!noShrub) for (const t of items.shrubs || []) obs.push([t[0], t[1], .6, 'shrub']); for (const t of items.tents || []) obs.push([t[0], t[1], 3.2, 'tent']); for (const t of items.rocks || []) obs.push([t[0], t[1], 1.4, 'rock']); }
  const pl = sim.pl || {}; for (const p of pl.pieces || []) obs.push([p.x, p.z, Math.max(p.padR || 0, 3.4), 'piece:' + p.kind]); for (const w of pl.work || []) obs.push([w.x, w.z, 2.6, 'work']); for (const c of pl.clearAll || []) obs.push([c.x, c.z, c.r || 2, c.corridor ? 'corridor' : 'pad']);
  return obs;
}
function findBench(sim, scene, P) {   /* bench_build.js findSite(), unchanged in substance */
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

/* the bin's work area in its own frame (page axes; x across the bin, z along it): the bin, the jig, the dunnage, the saw and offcut place, the crab's and the collector's stands */
const LAY = { CRAB: [2.3, 0, -PI / 2], ASIDE: [4.3, -1.7, -PI / 2], COLP: [4.6, .2, -PI / 2], COLTIP: [1.05, 0, -PI / 2], DUN: { x0: .35, x1: 2.65, z0: -1.7, z1: -2.7 }, SAW: { x0: .2, x1: 2.9, z: 2.25 }, OFFC: [1.55, 2.85] };
const AREA = { x0: -.6, x1: 5.7, z0: -3.2, z1: 3.3 };
function benchFootprint() {   /* the finished bench (frame, top, the crab parked in front) in world plan, as a list of boxes */
  const out = [], g = W3.bench; g.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(g); out.push([bb.min.x, bb.min.z, bb.max.x, bb.max.z, 'workbench']); return out;
}
const ownOrCrew = o => /^store_/.test(o.name) || (V.crewNodes && V.crewNodes.has(o));
function chooseBin(sim, scene) {
  const obsC = obstaclesFor(sim, scene, false).filter(o => !/^mesh:/.test(o[3])), boxes = sceneBoxes(scene, ownOrCrew).filter(b => hyp((b[0] + b[2]) / 2 - V.benchC.x, (b[1] + b[3]) / 2 - V.benchC.z) < 45).concat(benchFootprint()), yard = sim.pl.yard, rect = yard.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 };
  const cy = Math.cos(yard.yaw), sy = Math.sin(yard.yaw), inYard = (x, z) => { const dx = x - yard.x, dz = z - yard.z, lx = dx * cy - dz * sy, lz = dx * sy + dz * cy; return lx > -rect.left - .3 && lx < rect.right + .3 && lz > -rect.back - .3 && lz < rect.front + .3; };
  const bc = V.benchC, info = V.binInfo = { tried: 0, why: {} }, why = r => { info.why[r] = (info.why[r] || 0) + 1; }; let best = null;
  const fp = []; for (let x = AREA.x0; x <= AREA.x1 + 1e-6; x += .5) for (let z = AREA.z0; z <= AREA.z1 + 1e-6; z += .5) fp.push([x, z]);
  for (let r = 3; r <= 30; r += .5) { for (let k = 0; k < 36; k++) { const a = k * 2 * PI / 36, cx = bc.x + Math.cos(a) * r, cz = bc.z + Math.sin(a) * r;
    for (let yk = 0; yk < 8; yk++) { const yaw = yk * PI / 4, c = Math.cos(yaw), s = Math.sin(yaw), W = (x, z) => ({ x: cx + x * c + z * s, z: cz - x * s + z * c }); info.tried++;
      let bad = false;
      for (const b of boxes) { const l = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(p => { const dx = p[0] - cx, dz = p[1] - cz; return [dx * c - dz * s, dx * s + dz * c]; });
        const lx0 = Math.min(l[0][0], l[1][0], l[2][0], l[3][0]), lx1 = Math.max(l[0][0], l[1][0], l[2][0], l[3][0]), lz0 = Math.min(l[0][1], l[1][1], l[2][1], l[3][1]), lz1 = Math.max(l[0][1], l[1][1], l[2][1], l[3][1]);
        if (hyp(Math.max(AREA.x0 - lx1, 0, lx0 - AREA.x1), Math.max(AREA.z0 - lz1, 0, lz0 - AREA.z1)) < GAP + .05) { bad = true; why('box ' + b[4]); break; } } if (bad) continue;
      for (const o of obsC) { const dx = o[0] - cx, dz = o[1] - cz, lx = dx * c - dz * s, lz = dx * s + dz * c; if (hyp(Math.max(AREA.x0 - lx, 0, lx - AREA.x1), Math.max(AREA.z0 - lz, 0, lz - AREA.z1)) < o[2] + GAP) { bad = true; why(String(o[3]).replace(/[0-9]+/g, '')); break; } } if (bad) continue;
      let lo = 1e9, hi = -1e9; for (const p of fp) { const w = W(p[0], p[1]), h = H(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (lo < 1.05 || hi - lo > .3 || inYard(w.x, w.z)) { bad = true; why(lo < 1.05 ? 'sea' : hi - lo > .3 ? 'slope' : 'yard'); break; } } if (bad) continue;
      const sc = r + (hi - lo) * 6; if (!best || sc < best.sc) best = { sc, x: cx, z: cz, yaw, lo, hi, r }; } }
    if (best && r > best.r + 1.5) break; }
  info.pick = best; return best;
}

/* ------------------------------------------------ the world ------------------------------------------------ */
const W3 = { grp: null, bench: null, site: null }, FIX = {}, STOCK = {}, OFF = [], TL = {};
const CRAB = { grp: null, model: null, mixer: null, act: null, x: 0, z: 0, y: 0, yaw: 0, go: false, tx: 0, tz: 0, tyaw: 0, ks: 1.6, ready: false, wait: false, sh: {}, walking: false };
const COL = { grp: null, model: null, x: 0, z: 0, y: 0, yaw: 0, go: false, tx: 0, tz: 0, tyaw: 0, ks: 1.6, ready: false, wait: false, cargo: new Map(), v: .95, walking: false, path: [] };
const ARM = { post: null, boom: null, wrist: null, MOUNT: [0, .99, -.26] };
const DM = { hand: null, handT: null, v: 1.25, held: null, heldOff: null, tool: null, dirQ: null, dirQT: null };
const TOOLS = ['probe', 'grip', 'driver'], BAY = { grip: ['l', .29, .76, .25], probe: ['l', .29, .76, .06], driver: ['r', -.29, .76, .25] }, TLEN = { probe: .38, grip: .2, driver: .2 };
const S2W = (x, y, z) => { const v = new T.Vector3(x, y, z); W3.site.updateMatrixWorld(true); return v.applyMatrix4(W3.site.matrixWorld); };
const siteQ = q => { const r = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), V.syaw); return q ? r.multiply(q) : r; };
const yawQ = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a);
function finalW(id) { const P = PCS[id], l = binLocal(P.c); return { p: S2W(l.x, l.y + V.sbase, l.z).sub(new T.Vector3(0, 0, 0)), q: siteQ(bpQ(P.rpy)) }; }

function buildBench(g) {   /* the finished workbench: legs, rails, braces, battens, three boards (blueprints A0 and A); the camp's old bench is not touched */
  const add = (p, kind) => { const o = mkTimber('store_bench_' + p.id, p.LWT_m[0], p.LWT_m[1], p.LWT_m[2], kind); const c = bp(p.centre_m); o.root.position.set(c.x, c.y, c.z); o.root.quaternion.copy(bpQ(p.roll_pitch_yaw_deg)); g.add(o.root); };
  for (const p of FBP.pieces) if (p.kind !== 'wood screw' && !/bed|fill|key/.test(p.id) && p.centre_m[2] > 0) add(p, 'scaffold');
  for (const p of ABP.pieces) if (p.kind !== 'wood screw') add(p, /board/.test(p.id) ? 'scaffold' : 'pine');
  V.topY = ABP.pieces.find(p => p.id === 'board1').centre_m[2] + .019;
}
function buildTools() {   /* probe, grip, driver lying along the back of the new bench top (the crab's workshop) */
  TOOLS.forEach((k, i) => { const r = group('store_tool_' + k, W3.grp), L = TLEN[k];
    r.add(part('store_tool_' + k + '_m', a => { a.cyl(.022, .022, .05, 10, 0, -.025, 0, 'iron'); if (k === 'probe') { a.cyl(.008, .008, L - .06, 8, 0, -.05 - (L - .06) / 2, 0, 'steel'); a.cyl(.008, .001, .02, 8, 0, -L + .01, 0, 'red'); }
      if (k === 'grip') { a.box(.06, .05, .05, 0, -.075, 0, 'yellow'); a.box(.012, .1, .05, -.04, -.15, 0, 'steelD'); a.box(.012, .1, .05, .04, -.15, 0, 'steelD'); }
      if (k === 'driver') { a.cyl(.026, .026, .1, 10, 0, -.1, 0, 'blue'); a.cyl(.007, .007, .05, 8, 0, -.175, 0, 'steel'); } }));
    TL[k] = { grp: r, at: 'bench', i }; restTool(k); });
}
const benchSpot = k => { const i = TOOLS.indexOf(k), g = W3.bench; g.updateMatrixWorld(true); return new T.Vector3(.45 + i * .4, V.topY + .02, -.36).applyMatrix4(g.matrixWorld); };
function restTool(k) { const t = TL[k]; if (t.at === 'bench') { const p = benchSpot(k); t.grp.position.copy(p); t.grp.quaternion.copy(yawQ(V.byaw)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), PI / 2)); t.grp.position.y += .0; } }
function buildSite(g) {
  /* a level gravel bed where the bin stands (the blueprint: "level gravel beside the camp") */
  g.add(part('store_gravel_bed', a => { a.box(.9, .4, 1.6, 0, V.sbase - .2, 0, p => hash3(Math.round(p.x * 30), 0, Math.round(p.z * 30)) < .5 ? 'gravel' : 'gravel2'); }));
  /* the jig: four corner posts and two rails each way, outside the bin's walls (it starts on the collector) */
  const jig = group('store_jig', null); jig.add(part('store_jig_m', a => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(.04, .3, .04, sx * .24, .15, sz * .64, 'yellow'); for (const sz of [-1, 1]) a.box(.52, .03, .03, 0, .29, sz * .64, 'yellow'); for (const sx of [-1, 1]) a.box(.03, .03, 1.32, sx * .24, .29, 0, 'yellow'); })); FIX.jig = jig;
  /* two dunnage bearers, the saw (a bed on trestles, the blade on a carriage), the screw box, the stone tray */
  FIX.bear = [0, 1].map(i => { const o = group('store_bearer' + i, null); o.add(part('store_bearer' + i + '_m', a => a.box(.08, .08, 1.1, 0, .04, 0, 'wood'))); return o; });
  const saw = group('store_saw', null); saw.add(part('store_saw_bed', a => { a.box(2.7, .05, .3, 0, .725, 0, 'iron'); for (const x of [-1.2, 1.2]) { a.box(.06, .7, .06, x, .35, -.1, 'iron'); a.box(.06, .7, .06, x, .35, .1, 'iron'); } a.box(2.7, .06, .03, 0, .78, -.16, 'steelD'); }));
  const car = group('store_saw_car', saw); car.add(part('store_saw_car_m', a => { a.box(.1, .14, .44, 0, .27, 0, 'orange'); a.cyl(.11, .11, .01, 20, 0, .16, 0, 'blade', 'x'); })); car.position.set(1.2, .8, 0); FIX.saw = saw; FIX.car = car;
  FIX.box = group('store_screwbox', null); FIX.box.add(part('store_screwbox_m', a => { a.box(.22, .02, .14, 0, .01, 0, 'red'); for (const s of [-1, 1]) { a.box(.22, .06, .01, 0, .03, s * .065, 'red'); a.box(.01, .06, .14, s * .105, .03, 0, 'red'); } }));
  FIX.tray = group('store_tray', null); FIX.tray.add(part('store_tray_m', a => { a.box(.7, .02, .5, 0, .01, 0, 'iron'); for (const s of [-1, 1]) { a.box(.7, .16, .02, 0, .08, s * .24, 'iron'); a.box(.02, .16, .5, s * .34, .08, 0, 'iron'); } }));
  const stones = (name, n, sx, sz, h) => part(name, a => { for (let i = 0; i < n; i++) { const u = hash3(i, 7, 3), v = hash3(i, 11, 5), w = hash3(i, 13, 9), r = .035 + .03 * w; const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(u * 3, v * 3, w * 3)); m.setPosition((u - .5) * sx, r * .7 + h * hash3(i, 3, 1), (v - .5) * sz); a.add(new T.DodecahedronGeometry(r, 0), m, ['stone', 'stone2', 'stone3'][i % 3]); } });
  FIX.trayStones = stones('store_tray_stones', 70, .6, .4, .07); FIX.tray.add(FIX.trayStones);
  FIX.binStones = stones('store_bin_stones', 70, .26, 1.02, .05); FIX.binStones.visible = false; g.add(FIX.binStones); FIX.binStones.position.set(0, V.sbase, 0);
  V.stoneKg = 45; V.trayKg = 45; V.binKg = 0;
}
/* the stock rows of the cutting list: each a board (or the cleat blank) */
function buildStock() { for (const row of BP.cutting) { const [L, W, Tk] = row.stock_LWT, o = mkTimber('store_stock_' + row.stock_id, L, W, Tk, /cleat/.test(row.stock_id) ? 'pine' : 'scaffold'); o.id = row.stock_id; o.state = 'collector'; o.cut = 0; W3.grp.add(o.root); STOCK[row.stock_id] = o; } }

/* collector cargo: each loose thing rides on the bed in its own place (collector frame) */
const CB = { BY: 1.02 };
const colQ = () => yawQ(COL.yaw);
function colW(lp) { const c = Math.cos(COL.yaw), s = Math.sin(COL.yaw); return new T.Vector3(COL.x + lp.x * c + lp.z * s, COL.y + lp.y, COL.z - lp.x * s + lp.z * c); }
function colL(wp) { const c = Math.cos(COL.yaw), s = Math.sin(COL.yaw), dx = wp.x - COL.x, dz = wp.z - COL.z; return new T.Vector3(dx * c - dz * s, wp.y - COL.y, dx * s + dz * c); }
function toCargo(obj, wp, wq) { obj.position.copy(wp); obj.quaternion.copy(wq); COL.cargo.set(obj, { lp: colL(wp), lq: colQ().invert().multiply(wq) }); }
function poseCargo() { const q = colQ(); for (const [o, c] of COL.cargo) { o.position.copy(colW(c.lp)); o.quaternion.copy(q).multiply(c.lq); } }
function loadCargo() {   /* the load as it left camp: along the bed (collector local z is its length) */
  const along = yawQ(PI / 2); let y = CB.BY;
  for (const id of ['scaffold1', 'scaffold2', 'scaffold3']) { const S = STOCK[id]; toCargo(S.root, colW(new T.Vector3(0, y + S.T / 2, -.35)), colQ().multiply(along)); y += S.T; }
  { const S = STOCK.cleat_blank; toCargo(S.root, colW(new T.Vector3(0, y + S.T / 2, -.35)), colQ().multiply(along)); }
  FIX.bear.forEach((b, i) => toCargo(b, colW(new T.Vector3(i ? .33 : -.33, CB.BY, -.35)), colQ()));
  toCargo(FIX.saw, colW(new T.Vector3(0, CB.BY + .25, -.4)), colQ().multiply(yawQ(PI / 2)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PI))); FIX.saw.visible = true;
  toCargo(FIX.jig, colW(new T.Vector3(0, CB.BY + .4, -.1)), colQ());
  toCargo(FIX.box, colW(new T.Vector3(.3, CB.BY + .45, .35)), colQ());
  toCargo(FIX.tray, colW(new T.Vector3(-.05, CB.BY, .45)), colQ());
  for (const id in PCS) if (PCS[id].screw) { PCS[id].state = 'box'; }
}
/* the saw was carried upside down on the bed (legs up): set down the right way */

/* ------------------------------------------------ robots ------------------------------------------------ */
function b64buf(b64) { const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); return buf.buffer; }
function loadCollector() {
  if (COL.wait) return; COL.wait = true;
  const done = () => { try { const b64 = root.LI_COLLECTOR_LIVE_B64; if (!b64 || !T.GLTFLoader) { V.failed = 'the collector model file did not load'; return; }
    new T.GLTFLoader().parse(b64buf(b64), '', gl => { const m = gl.scene; m.name = 'store_col_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; });
      m.scale.setScalar(COL.ks); const g = COL.grp = new T.Group(); g.name = 'store_collector'; g.add(m); COL.model = m; W3.grp.add(g); g.add(part('store_col_bed', a => { a.box(.9, .04, 1.5, 0, CB.BY - .02, -.05, 'wood'); }));
      COL.ready = true; poseCol(); loadCargo(); }, e => { V.failed = 'the collector model did not parse'; ERR('col', e); }); } catch (e) { ERR('col', e); V.failed = 'the collector model did not load'; } };
  if (root.LI_COLLECTOR_LIVE_B64) { done(); return; }
  const s = document.createElement('script'); s.src = '../assets/collector/collector_live_b64.js'; s.onload = done; s.onerror = () => { V.failed = 'the collector model file is missing'; }; document.head.appendChild(s);
}
function loadCrab() {
  if (CRAB.wait) return; CRAB.wait = true;
  const done = () => { try { if (CRAB.model) return; const b64 = root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]; if (!b64 || !T.GLTFLoader) { V.failed = 'the crab model file did not load'; return; }
    new T.GLTFLoader().parse(b64buf(b64), '', gl => { const m = gl.scene; m.name = 'store_crab_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material && o.material.name === 'Glow') { o.material = o.material.clone(); if (o.material.emissive) o.material.emissive.setRGB(0, 0, 0); o.material.emissiveIntensity = 0; } });
      m.scale.setScalar(CRAB.ks); const g = CRAB.grp = new T.Group(); g.name = 'store_crab'; g.add(m); CRAB.model = m; W3.grp.add(g); CRAB.mixer = new T.AnimationMixer(m); const clip = (gl.animations || []).find(c => c.name === 'walk'); if (clip) { CRAB.act = CRAB.mixer.clipAction(clip); CRAB.act.play(); CRAB.mixer.update(0); }
      ARM.post = part('store_arm_post', a => { a.cyl(.035, .045, .3, 10, 0, .15, 0, 'iron'); a.cyl(.06, .06, .05, 12, 0, .3, 0, 'yellow'); }); ARM.post.position.set(ARM.MOUNT[0], ARM.MOUNT[1] - .3, ARM.MOUNT[2]); g.add(ARM.post);
      ARM.boom = part('store_arm_boom', a => { a.cyl(.03, .03, 1, 10, 0, 0, .5, 'yellow', 'z'); }); W3.grp.add(ARM.boom); ARM.wrist = part('store_arm_wrist', a => { a.cyl(.04, .04, .06, 10, 0, 0, 0, 'iron'); }); W3.grp.add(ARM.wrist);
      buildShells(m); CRAB.x = V.crabHome[0]; CRAB.z = V.crabHome[1]; CRAB.yaw = V.crabHome[2]; CRAB.ready = true; poseCrab(); }, e => { V.failed = 'the crab model did not parse'; ERR('crab', e); }); } catch (e) { ERR('crab', e); V.failed = 'the crab model did not load'; } };
  if (root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]) { done(); return; }
  const s = document.createElement('script'); s.src = '../assets/collector/world_robots/robot_' + CRAB_HASH + '_live.js'; s.onload = done; s.onerror = () => { V.failed = 'the crab model file is missing'; }; document.head.appendChild(s);
}
function buildShells(m) { for (const [side, name] of [['l', 'shell_l'], ['r', 'shell_r']]) { const sh = m.getObjectByName(name); if (!sh) continue; const g = sh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
  CRAB.sh[side] = { sh, p0: sh.position.clone(), q0: sh.quaternion.clone(), piv: new T.Vector3(sh.position.x, sh.position.y + bb.max.y, sh.position.z + bb.max.z), t: 0, tT: 0 }; } }
function poseShells(dt) { for (const k in CRAB.sh) { const s = CRAB.sh[k]; s.t = toward(s.t, s.tT, 1.6 * dt); const e = s.t * s.t * (3 - 2 * s.t), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 1.75 * e); s.sh.quaternion.copy(q).multiply(s.q0); s.sh.position.copy(s.p0).sub(s.piv).applyQuaternion(q).add(s.piv); } }
function crabL2W(x, y, z) { const s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw); return new T.Vector3(CRAB.x + z * s + x * c, CRAB.y + y, CRAB.z + z * c - x * s); }
const bayW = k => { const b = BAY[k]; return crabL2W(b[1], b[2], b[3]); };
const groundY = (x, z) => { const s = V.siteXZ; if (s && hyp(x - s.x, z - s.z) < 1.2) return Math.max(H(x, z), V.sbase); return H(x, z); };
function poseCrab() { if (!CRAB.grp) return; CRAB.y = groundY(CRAB.x, CRAB.z) + .02; CRAB.grp.position.set(CRAB.x, CRAB.y, CRAB.z); CRAB.grp.rotation.y = CRAB.yaw; }
function poseCol() { if (!COL.grp) return; COL.y = groundY(COL.x, COL.z) + .02; COL.grp.position.set(COL.x, COL.y, COL.z); COL.grp.rotation.y = COL.yaw; }
function drive(R, dt, v, turn) {
  R.walking = false; if (!R.go) return; const dx = R.tx - R.x, dz = R.tz - R.z, d = hyp(dx, dz);
  if (d > .03) { const want = Math.atan2(dx, dz), back = R.back, da = wrap((back ? want + PI : want) - R.yaw); R.walking = true; R.yaw += clamp(da, -turn * dt, turn * dt); if (Math.abs(da) < .12) { const ds = Math.min(d, v * dt); R.x += dx / d * ds; R.z += dz / d * ds; } }
  else { const da = wrap(R.tyaw - R.yaw); if (Math.abs(da) > .01) { R.walking = true; R.yaw += clamp(da, -turn * dt, turn * dt); } else { R.yaw = R.tyaw; R.go = false; } }
}
function crabStep(dt) { drive(CRAB, dt, .85, 1.7); if (CRAB.walking && CRAB.mixer) CRAB.mixer.update(dt * 1.6); }
function colStep(dt) { drive(COL, dt, COL.v, 1.2); }
/* the arm: post on the crab's back, one telescoping boom to the wrist, the tool hanging (or turned) from the wrist */
function mountW() { return crabL2W(ARM.MOUNT[0], ARM.MOUNT[1], ARM.MOUNT[2]); }
function poseArm() {
  if (!ARM.boom) return; const A = mountW(), B = DM.hand, d = A.distanceTo(B); ARM.boom.position.copy(A); ARM.boom.scale.set(1, 1, Math.max(.01, d)); ARM.boom.lookAt(B); ARM.wrist.position.copy(B);
  const t = DM.tool && TL[DM.tool]; if (t) { t.grp.position.copy(B); t.grp.quaternion.copy(DM.dirQ); }
  if (DM.held && DM.heldOff) { const o = DM.held.root || DM.held; const m = new T.Matrix4().compose(B, DM.dirQ, new T.Vector3(1, 1, 1)).multiply(DM.heldOff); m.decompose(o.position, o.quaternion, new T.Vector3()); }
}
function stowPt() { return crabL2W(0, 1.45, .35); }
function tickHand(dt) { const D = DM, d = D.hand.distanceTo(D.handT), s = D.v * dt; if (d <= s) D.hand.copy(D.handT); else D.hand.lerp(D.handT, s / d); const a = D.dirQ.angleTo(D.dirQT); if (a > 1e-6) D.dirQ.rotateTowards(D.dirQT, 1.6 * dt); if (D.stow) D.handT.copy(stowPt()); }

/* ------------------------------------------------ the script: generators of physical acts; each waits until it has happened ------------------------------------------------ */
const Q = { gen: null, wait: null }, until = f => ({ f });
function* wait(s) { let t = 0; yield until(dt => (t += dt) >= s); }
function* hand(p, v) { DM.stow = false; DM.handT.copy(p); DM.v = v || 1.25; yield until(() => DM.hand.distanceTo(DM.handT) < 1e-4); }
function* turnTo(q) { DM.dirQT.copy(q); yield until(() => DM.dirQ.angleTo(DM.dirQT) < 1e-4); DM.dirQ.copy(DM.dirQT); }
function* stow() { DM.stow = true; DM.v = 1.4; yield until(() => DM.hand.distanceTo(stowPt()) < .02); }
function* walk(x, z, yaw) { yield* stow(); CRAB.go = true; CRAB.tx = x; CRAB.tz = z; CRAB.tyaw = yaw; yield until(() => !CRAB.go); }
function* colDrive(pts, yaw) { for (const p of pts) { COL.go = true; COL.tx = p[0]; COL.tz = p[1]; COL.tyaw = yaw; yield until(() => !COL.go); } }
const S = (a) => { const w = S2W(a[0], 0, a[1]); return [w.x, w.z, a[2] === undefined ? 0 : a[2] + V.syaw]; };
const hangQ = () => yawQ(CRAB.yaw);
function* shell(side, open) { const s = CRAB.sh[side]; if (!s) return; s.tT = open ? 1 : 0; yield until(() => s.t === s.tT); }
function* toBay(k) { const b = bayW(k), side = BAY[k][0]; yield* shell(side, true); yield* turnTo(hangQ()); yield* hand(b.clone().add(new T.Vector3(0, .5, 0))); yield* hand(bayW(k), .5); TL[k].at = 'shell'; DM.tool = null; yield* wait(.1); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* shell(side, false); }
function* fromBay(k) { const side = BAY[k][0]; yield* shell(side, true); yield* turnTo(hangQ()); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* hand(bayW(k), .5); TL[k].at = 'hand'; DM.tool = k; yield* wait(.1); yield* hand(bayW(k).add(new T.Vector3(0, .5, 0))); yield* shell(side, false); }
function* change(k) { if (DM.tool === k) return; if (DM.tool) yield* toBay(DM.tool); yield* fromBay(k); }
/* the grip takes a thing lying at its pose: the wrist comes down over its top, the thing is then rigid under the jaws until let go */
function topOf(obj) { obj.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(obj); return { c: bb.getCenter(new T.Vector3()), top: bb.max.y, hh: (bb.max.y - bb.min.y) / 2 }; }
function* grasp(obj, wobj) { const t = topOf(obj), q = obj.quaternion, e = new T.Euler().setFromQuaternion(q, 'YXZ'), hq = yawQ(e.y), above = new T.Vector3(t.c.x, t.top + TLEN.grip, t.c.z);
  yield* turnTo(hq); yield* hand(above.clone().add(new T.Vector3(0, .45, 0))); yield* hand(above, .5);
  COL.cargo.delete(obj); DM.held = wobj || { root: obj }; const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(obj.position, obj.quaternion, new T.Vector3(1, 1, 1)); DM.heldOff = hm.invert().multiply(om); yield* wait(.15); yield* hand(above.clone().add(new T.Vector3(0, .5, 0)), .8); }
/* carry the held thing so that it ends at (p, q): the head turns about its wrist on the way */
function* setAt(p, q, hover) { const D = DM, off = D.heldOff, op = new T.Vector3(), oq = new T.Quaternion(); off.decompose(op, oq, new T.Vector3()); const hq = q.clone().multiply(oq.clone().invert()), wp = p.clone().sub(op.clone().applyQuaternion(hq));
  const lift = Math.max(wp.y, D.hand.y) + (hover || .45); yield* hand(new T.Vector3(D.hand.x, lift, D.hand.z)); D.dirQT.copy(hq); yield* hand(new T.Vector3(wp.x, lift, wp.z)); yield* turnTo(hq); yield* hand(wp, .4); }
function* letGo() { yield* wait(.15); const o = DM.held; DM.held = null; DM.heldOff = null; yield* hand(DM.hand.clone().add(new T.Vector3(0, .35, 0)), .8); yield* turnTo(hangQ()); return o; }
function* move(obj, p, q, hover) { yield* grasp(obj); yield* setAt(p, q, hover); yield* letGo(); }

/* where things go at the site (bin frame) */
const gY = (lx, lz) => { const w = S2W(lx, 0, lz); return H(w.x, w.z); };
const flat = (yaw) => siteQ(yawQ(yaw || 0));
const PILE = { stock: -1.85, boards: -2.2, small: -2.55 }, PH = { stock: 0, boards: 0, small: 0 };
function pileSpot(k, Tk, xOff) { const y = gY(1.5, (LAY.DUN.z0 + LAY.DUN.z1) / 2) + .08 + PH[k] + Tk / 2; PH[k] += Tk; return S2W(1.5 + (xOff || 0), y, PILE[k]); }
function* unload() {
  for (let i = 0; i < 2; i++) yield* move(FIX.bear[i], S2W(i ? 1.6 : 1.4, gY(1.5, (LAY.DUN.z0 + LAY.DUN.z1) / 2), (LAY.DUN.z0 + LAY.DUN.z1) / 2), flat(0));
  yield* move(FIX.saw, S2W((LAY.SAW.x0 + LAY.SAW.x1) / 2, V.sawY = gY((LAY.SAW.x0 + LAY.SAW.x1) / 2, LAY.SAW.z), LAY.SAW.z), flat(0), .9);
  for (const id of ['scaffold1', 'scaffold2', 'scaffold3', 'cleat_blank']) { const St = STOCK[id]; yield* move(St.root, pileSpot('stock', St.T), flat(0)); St.state = 'dunnage'; }
  yield* move(FIX.box, S2W(2.45, gY(2.45, PILE.small), PILE.small), flat(0)); FIX.boxAt = 'dunnage';
}
function* probeCorners() { yield* change('probe'); for (const [x, z] of [[-.2, -.6], [.2, -.6], [.2, .6], [-.2, .6]]) { const p = S2W(x, V.sbase + TLEN.probe, z); yield* hand(p.clone().add(new T.Vector3(0, .3, 0))); yield* hand(p, .4); yield* wait(.2); (V.readings = V.readings || []).push(+(DM.hand.y - TLEN.probe).toFixed(3)); yield* hand(p.clone().add(new T.Vector3(0, .3, 0))); } }
function* setJig() { yield* change('grip'); yield* move(FIX.jig, S2W(0, V.sbase, 0), flat(0)); FIX.jigAt = 'site'; }
/* the saw: a stock row on the bed, its left end at the bed's left stop; each cut: the carriage runs to the mark, the blade passes, the piece is lifted off */
const BED = () => ({ x0: LAY.SAW.x0 + .05, y: V.sawY + .75 });
function* sawPass(x) { const car = FIX.car; yield until(dt => { car.position.x = toward(car.position.x, x, .6 * dt); return car.position.x === x; }); yield until(dt => { car.position.y = toward(car.position.y, .66, .3 * dt); return car.position.y === .66; }); yield* wait(.4); yield until(dt => { car.position.y = toward(car.position.y, .8, .4 * dt); return car.position.y === .8; }); }
function* cutRow(row) {
  const St = STOCK[row.stock_id], b = BED(); yield* change('grip');
  yield* move(St.root, S2W(b.x0 + St.L / 2 - (LAY.SAW.x0 + LAY.SAW.x1) / 2 + (LAY.SAW.x0 + LAY.SAW.x1) / 2, b.y + St.T / 2, LAY.SAW.z), flat(0)); St.state = 'saw'; let x0 = b.x0;
  for (const c of row.ordered_crosscuts) {
    const L = c.length, k = c.kerf; yield* sawPass(x0 + L + k / 2 - (LAY.SAW.x0 + LAY.SAW.x1) / 2);
    /* the piece now exists: it is the first L metres of the stock; the stock is what is left after the kerf */
    const P = PCS[c.piece], o = mkTimber('store_' + P.id, P.L, P.W, P.T, P.kind.includes('cleat') ? 'pine' : 'scaffold'); W3.grp.add(o.root); o.root.position.copy(S2W(x0 + L / 2, b.y + St.T / 2, LAY.SAW.z)); o.root.quaternion.copy(flat(0)); P.root = o.root; P.state = 'cut';
    const nl = St.L - L - k; setLen(St, nl); prevPos.delete(St.root); /* (the rest of the board does not move; only its centre, now that a piece is off it) */ x0 += L + k; St.root.position.copy(S2W(x0 + nl / 2, b.y + St.T / 2, LAY.SAW.z)); V.cuts++; V.kerf += k * St.W * St.T;
    if (Math.abs(nl - c.remainder_after) > 1e-6) ERR('cut', c.piece + ' remainder ' + nl + ' not ' + c.remainder_after);
    const cleat = /cleat/.test(c.piece); yield* move(P.root, cleat ? pileSpot('small', P.T) : pileSpot('boards', P.T), flat(0)); P.state = 'staged'; yield* stowIfFar();
  }
  St.state = 'offcut'; St.root.name = 'store_offcut_' + row.stock_id; OFF.push({ id: row.stock_id, o: St, L: St.L });
  const n = OFF.length - 1; yield* move(St.root, S2W(LAY.OFFC[0] - .5 + (n % 2) * 1.2, gY(LAY.OFFC[0], LAY.OFFC[1]) + St.T / 2 + Math.floor(n / 2) * .04, LAY.OFFC[1] + (St.W < .1 ? .3 : 0)), flat(0));
}
function* stowIfFar() { /* nothing: the crab stands where it can reach the saw, the dunnage and the bin */ }
function* placePiece(id) { const P = PCS[id], f = finalW(id); yield* change('grip'); yield* grasp(P.root); P.state = 'grip'; yield* setAt(f.p, f.q, .35); yield* letGo(); P.root.position.copy(f.p); P.root.quaternion.copy(f.q); P.state = 'placed'; }
/* a screw: the driver's socket takes it from the box, turns it along its blueprint axis and drives it in from outside the wall */
function screwDir(P) { const ax = new T.Vector3(1, 0, 0).applyQuaternion(bpQ(P.rpy)), toC = new T.Vector3(BC[0] - P.c[0], 0, -(BC[1] - P.c[1])); return ax.dot(toC) >= 0 ? ax : ax.negate(); }   /* in the bin frame */
function* driveScrew(id) {
  const P = PCS[id], f = finalW(id), dirL = screwDir(P), dirW = dirL.clone().applyQuaternion(siteQ()), boxP = FIX.box.position.clone().add(new T.Vector3(0, .05, 0));
  yield* turnTo(hangQ()); yield* hand(boxP.clone().add(new T.Vector3(0, TLEN.driver + .3, 0))); yield* hand(boxP.clone().add(new T.Vector3(0, TLEN.driver + P.L / 2, 0)), .4);
  P.root = mkScrew(P); W3.grp.add(P.root); P.state = 'driver'; const sq = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0));
  { const hm = new T.Matrix4().compose(DM.hand, DM.dirQ, new T.Vector3(1, 1, 1)), om = new T.Matrix4().compose(new T.Vector3(DM.hand.x, DM.hand.y - TLEN.driver - P.L / 2, DM.hand.z), DM.dirQ.clone().multiply(sq), new T.Vector3(1, 1, 1)); DM.held = { root: P.root }; DM.heldOff = hm.invert().multiply(om); }
  yield* hand(DM.hand.clone().add(new T.Vector3(0, .35, 0)));
  /* the tool's down axis along the drive direction; the screw's own x along it too (its blueprint orientation, flipped so the head is behind) */
  const fq = f.q.clone(); const ax = new T.Vector3(1, 0, 0).applyQuaternion(fq); if (ax.dot(dirW) < 0) fq.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), PI));
  const out = f.p.clone().sub(dirW.clone().multiplyScalar(P.L + .02));
  yield* setAtFree(out, fq); /* in along its axis, turning */ yield* setAtFree(f.p, fq, .05);
  DM.held = null; DM.heldOff = null; P.root.position.copy(f.p); P.root.quaternion.copy(fq); P.state = 'placed';
  yield* hand(DM.hand.clone().sub(dirW.clone().multiplyScalar(.12)), .4); yield* hand(DM.hand.clone().add(new T.Vector3(0, .3, 0))); yield* turnTo(hangQ());
}
function* setAtFree(p, q, v) { const D = DM, op = new T.Vector3(), oq = new T.Quaternion(); D.heldOff.decompose(op, oq, new T.Vector3()); const hq = q.clone().multiply(oq.clone().invert()), wp = p.clone().sub(op.clone().applyQuaternion(hq)); if (!v) { yield* hand(new T.Vector3(wp.x, Math.max(wp.y, D.hand.y) + .2, wp.z)); yield* turnTo(hq); } yield* hand(wp, v || .8); }

const done = new Set();   /* the pieces installed so far (only ever the 'installs' of finished steps) */
const installed = () => [...done];
function* doStep(st, body, view) { V.stepNo = st.n; V.say = 'Step ' + st.n + ' of ' + V.nSteps + ': ' + st.action; V.view = view; aim(view, true); V.log.push(st.n); yield* body();
  for (const id of st.installs) { if (PCS[id].state !== 'placed') { V.refusal = { step: st.n, id, state: PCS[id].state }; throw new Error(id + ' is not in place'); } PCS[id].state = 'installed'; done.add(id); } V.doneSteps = st.n; }
function* script() {
  const ST = BP.steps;
  yield* doStep(ST[0], function* () {
    /* the tools: from the new bench into the shell bays */
    for (const k of TOOLS) { const t = TL[k], p = t.grp.position.clone(); yield* turnTo(t.grp.quaternion.clone()); yield* hand(p.clone().add(new T.Vector3(0, .4, 0))); yield* hand(p, .4); t.at = 'hand'; DM.tool = k; yield* wait(.1); yield* hand(p.clone().add(new T.Vector3(0, .4, 0))); yield* turnTo(hangQ()); yield* toBay(k); }
    /* both to the site */
    const cp = S(LAY.COLP), cr = S(LAY.CRAB); V.view = 'travel'; aim('travel', true); const side = Q.side = { gen: (function* () { yield* colDrive([[cp[0], cp[1]]], cp[2]); })(), wait: null }; yield* walk(cr[0], cr[1], cr[2]); yield until(() => !side.gen);
    V.view = 'site'; aim('site', true); V.warp = 1.6; yield* fromBay('grip'); yield* unload(); yield* probeCorners(); yield* setJig();
  }, 'workshop');
  V.warp = 2;
  yield* doStep(ST[1], function* () { for (const row of BP.cutting) yield* cutRow(row); }, 'site');
  V.warp = 1.6;
  for (let i = 2; i < 10; i++) { const st = ST[i]; yield* doStep(st, function* () { const host = st.installs[0], sc = st.installs.slice(1); yield* placePiece(host); if (sc.length) { yield* change('driver'); for (const id of sc) yield* driveScrew(id); yield* change('grip'); } }, 'bin'); }
  yield* doStep(ST[10], function* () {
    yield* change('grip'); yield* move(FIX.jig, S2W(-.05, gY(-.05, -1.55), -1.55), flat(PI / 2)); FIX.jigAt = 'dunnage'; yield* toBay('grip');
    const a = S(LAY.ASIDE); yield* walk(a[0], a[1], a[2]); const t = S(LAY.COLTIP); yield* colDrive([[t[0], t[1]]], t[2]);
    /* the tray tips on its rear edge; the stones slide out; the mass goes from the tray to the bin */
    const tr = FIX.tray, c = COL.cargo.get(tr), q0 = c.lq.clone(); let k = 0; const ax = new T.Vector3(1, 0, 0);
    yield until(dt => { k = Math.min(1, k + .5 * dt); c.lq.copy(q0).multiply(new T.Quaternion().setFromAxisAngle(ax, -1.0 * k)); return k >= 1; });
    let m = 0; FIX.binStones.visible = true; yield until(dt => { m = Math.min(1, m + .35 * dt); V.binKg = V.stoneKg * m; V.trayKg = V.stoneKg - V.binKg; FIX.trayStones.scale.setScalar(Math.max(.001, 1 - m)); FIX.binStones.scale.set(1, Math.max(.001, m), 1); return m >= 1; });
    FIX.trayStones.visible = false; k = 1; yield until(dt => { k = Math.max(0, k - .5 * dt); c.lq.copy(q0).multiply(new T.Quaternion().setFromAxisAngle(ax, -1.0 * k)); return k <= 0; });
    const p = S(LAY.COLP); yield* colDrive([[p[0], p[1]]], p[2]);
  }, 'bin');
  V.say = 'The stone bin is built: 24 pieces in place, the shelf kept on the dunnage for the shed. The first ' + V.stoneKg + ' kg of stone is in.'; V.finished = true; V.view = 'bin'; aim('bin', true);
}
function runGen(S_, dt) { let guard = 0; while (S_.gen && guard++ < 80) { if (S_.wait) { if (!S_.wait.f(dt)) return; S_.wait = null; } let r; try { r = S_.gen.next(); } catch (e) { ERR('script', e); S_.gen = null; V.failed = 'the crab stopped: ' + (e && e.message); return; } if (r.done) { S_.gen = null; return; } S_.wait = r.value; } }
const prevPos = new Map();
function trackJumps() { const list = [['crab', CRAB.grp], ['collector', COL.grp]]; for (const id in PCS) if (PCS[id].root) list.push([id, PCS[id].root]); for (const k in STOCK) list.push([k, STOCK[k].root]); for (const k of TOOLS) list.push([k, TL[k].grp]);
  for (const [n, o] of list) { if (!o) continue; const p = o.position, q = prevPos.get(o); if (q) { const d = hyp(p.x - q.x, p.y - q.y, p.z - q.z); if (d > V.jump) { V.jump = d; V.jumpWhat = n; } q.x = p.x; q.y = p.y; q.z = p.z; } else prevPos.set(o, { x: p.x, y: p.y, z: p.z }); } }
function tick1(dt) {
  if (!V.settled && CRAB.ready) { DM.hand.copy(stowPt()); DM.handT.copy(DM.hand); DM.dirQ.copy(hangQ()); DM.dirQT.copy(DM.dirQ); DM.stow = true; V.settled = true; }
  V.t += dt; if (V.started) { if (Q.side && Q.side.gen) runGen(Q.side, dt); runGen(Q, dt); crabStep(dt); colStep(dt); }
  if (CRAB.ready) { tickHand(dt); poseCrab(); poseShells(dt); } poseCol(); poseCargo(); poseArm(); for (const k of TOOLS) if (TL[k].at === 'shell') { TL[k].grp.position.copy(bayW(k)); TL[k].grp.quaternion.copy(hangQ()); } trackJumps();
  if (V.started && V.moveAt === null && (CRAB.walking || DM.hand.distanceTo(DM.handT) > 1e-3)) V.moveAt = performance.now();
}
function tick(dt) { const K = V.started && !V.finished ? (V.warp || 1) : 1, cap = K > 1 ? 1 / 60 : 1 / 30, n = Math.max(1, Math.ceil(dt * K / cap - 1e-6)); for (let i = 0; i < n; i++) tick1(dt * K / n); }

/* ------------------------------------------------ the camera ------------------------------------------------ */
function viewPts(view) {
  const P = []; const add = (p, r) => { for (const dx of [-r, r]) for (const dz of [-r, r]) for (const y of [0, 1.3]) P.push(new T.Vector3(p.x + dx, (p.y || 0) + y, p.z + dz)); };
  const site = S2W(2.2, V.sbase, 0), bench = V.benchC3, crab = new T.Vector3(CRAB.x, CRAB.y, CRAB.z), col = new T.Vector3(COL.x, COL.y, COL.z);
  if (view === 'workshop') { add(bench, 1.3); add(crab, .8); add(col, 1); return { A: bench.clone().lerp(col, .3), P }; }
  if (view === 'travel') { add(crab, 1.2); add(col, 1.4); return { A: crab.clone().lerp(col, .5), P }; }
  if (view === 'bin') { add(S2W(1.1, V.sbase, 0), 1.6); add(crab, .7); return { A: S2W(1.1, V.sbase + .3, 0), P }; }
  add(site, 3); return { A: site, P };
}
function aim(view, auto) {
  V.view = view; if (!V.ready || !CRAB.ready) return false; const g = root.__gift; if (!g || !g.focus) return false;
  try { const sp = viewPts(view); let r = 0; for (const p of sp.P) r = Math.max(r, hyp(p.x - sp.A.x, p.z - sp.A.z)); const dist = clamp(r * 4 + 7, 13, 45), th = view === 'workshop' || view === 'travel' ? (V.syaw || 0) + PI / 2 + .55 : (V.syaw || 0) - PI / 2 + .55;   /* at the bin: from the far side, the bin in front of the crab */
    if (g.own) g.own('store look'); const c = V.camArg; if (c && 'theta' in c && false) { c.tx = sp.A.x; } else g.focus(sp.A.x, sp.A.z, dist, th, .9); if (!auto) { V.looks = (V.looks || 0) + 1; V.autoDone = true; } V.focusN = (V.focusN || 0) + 1; return true; } catch (e) { ERR('focus', e); return false; }
}

/* for the page test: every fixed thing of the store page (bench, bin site work area, saw, dunnage, jig) as a box in plan, against every scene object not the page's own: least gap */
function clash() {
  const out = { n: 0, bad: [], minGap: 1e9, distBench: null }; if (!V.ready) return out;
  const scene = sceneBoxes(SCENE, ownOrCrew);
  const c = Math.cos(V.syaw), s = Math.sin(V.syaw), corners = []; for (const x of [AREA.x0, AREA.x1]) for (const z of [AREA.z0, AREA.z1]) corners.push([V.siteXZ.x + x * c + z * s, V.siteXZ.z - x * s + z * c]);
  const toL = (x, z) => { const dx = x - V.siteXZ.x, dz = z - V.siteXZ.z; return [dx * c - dz * s, dx * s + dz * c]; };
  const ours = [['work area (bin, jig, dunnage, saw, stands)', null]]; W3.bench.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(W3.bench); ours.push(['new workbench', [bb.min.x, bb.min.z, bb.max.x, bb.max.z]]);
  for (const b of scene) { out.n++;
    /* the work area is a turned rectangle: the gap is from the box's corners and the area's corners */
    const bc = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(p => toL(p[0], p[1])); let lx0 = 1e9, lx1 = -1e9, lz0 = 1e9, lz1 = -1e9; for (const p of bc) { lx0 = Math.min(lx0, p[0]); lx1 = Math.max(lx1, p[0]); lz0 = Math.min(lz0, p[1]); lz1 = Math.max(lz1, p[1]); }
    const g1 = hyp(Math.max(AREA.x0 - lx1, 0, lx0 - AREA.x1), Math.max(AREA.z0 - lz1, 0, lz0 - AREA.z1)); let wx0 = 1e9, wx1 = -1e9, wz0 = 1e9, wz1 = -1e9; for (const p of corners) { wx0 = Math.min(wx0, p[0]); wx1 = Math.max(wx1, p[0]); wz0 = Math.min(wz0, p[1]); wz1 = Math.max(wz1, p[1]); }
    const g2 = hyp(Math.max(wx0 - b[2], 0, b[0] - wx1), Math.max(wz0 - b[3], 0, b[1] - wz1)), gap = Math.max(g1, g2);
    out.minGap = Math.min(out.minGap, gap); if (gap < GAP) out.bad.push('work area / ' + b[4] + ' (' + gap.toFixed(2) + ' m)');
    const bg = hyp(Math.max(bb.min.x - b[2], 0, b[0] - bb.max.x), Math.max(bb.min.z - b[3], 0, b[1] - bb.max.z)); if (bg < .05 && !/terrain|ground|water|sea/i.test(b[4])) out.bad.push('new workbench / ' + b[4] + ' (' + bg.toFixed(2) + ' m)'); }
  /* and the workbench against the work area */
  { const bc = [[bb.min.x, bb.min.z], [bb.max.x, bb.min.z], [bb.max.x, bb.max.z], [bb.min.x, bb.max.z]].map(p => toL(p[0], p[1])); let lx0 = 1e9, lx1 = -1e9, lz0 = 1e9, lz1 = -1e9; for (const p of bc) { lx0 = Math.min(lx0, p[0]); lx1 = Math.max(lx1, p[0]); lz0 = Math.min(lz0, p[1]); lz1 = Math.max(lz1, p[1]); }
    out.benchGap = hyp(Math.max(AREA.x0 - lx1, 0, lx0 - AREA.x1), Math.max(AREA.z0 - lz1, 0, lz0 - AREA.z1)); if (out.benchGap < GAP) out.bad.push('work area / new workbench'); }
  out.distBench = hyp(V.siteXZ.x - V.benchC.x, V.siteXZ.z - V.benchC.z); out.ours = ours.length; return out;
}

/* ------------------------------------------------ the panel and the music (as the bench page) ------------------------------------------------ */
const UI = { p: null, say: null, count: null, go: null, look: null, text: '', countText: '', ready: false };
function buildUi() {
  const st = document.createElement('style'); st.textContent =
    '#bench{display:none!important}' +
    '#sb-panel{position:fixed;left:10px;right:10px;bottom:74px;z-index:12;margin:0 auto;max-width:600px;padding:10px 14px 12px;border-radius:14px;background:rgba(244,238,222,.96);color:#2b2620;font:700 17px/1.3 Georgia,serif;box-shadow:0 2px 10px rgba(0,0,0,.3);touch-action:manipulation}' +
    '#sb-say{min-height:22px}#sb-say.bad{color:#9a2d16}#sb-count{font-weight:700;font-size:15px;margin-top:3px;color:#2b2620}' +
    '#sb-row{display:flex;gap:10px;margin-top:9px}#sb-row button{flex:1;min-height:50px;border-radius:25px;border:2px solid #2b2620;font:700 17px Georgia,serif;background:#f4eede;color:#2b2620;padding:0 12px;cursor:pointer;touch-action:manipulation}' +
    '#sb-row #sb-go{background:#2f7d3a;border-color:#1f5a28;color:#fff;flex:1.7}#sb-row button:active{transform:scale(.97)}';
  document.documentElement.appendChild(st);
  const p = document.createElement('div'); p.id = 'sb-panel'; p.innerHTML = '<div id="sb-say"></div><div id="sb-count"></div><div id="sb-row"><button id="sb-go" type="button">Build the stone bin</button><button id="sb-look" type="button">Look at the work</button></div>'; document.body.appendChild(p);
  /* MUSIC (preview only, the bench page's player): the owner's own tracks in turn after the first tap, fade in, a mute button shows the track */
  let song = null; const SONGS = [['county_file', 'County file'], ['cheeky_plucker', 'Cheeky plucker'], ['crossing_over', 'Crossing over'], ['my_song_3', 'My Song 3'], ['smokers_delight', 'Smokers delight'], ['trapdoor_techno', 'Trapdoor techno'], ['a_bent_ugly', 'A bent ugly']];
  let track = 0, btn = null, vol = 0; const label = () => { if (btn) btn.textContent = (song.muted ? 'Music off' : 'Music on') + ' · ' + SONGS[track][1]; };
  const music = () => { if (song) return; try { song = new Audio(); song.volume = 0; const playIt = () => { song.src = 'music/' + SONGS[track][0] + '.m4a'; const pr = song.play(); if (pr && pr.catch) pr.catch(() => {}); label(); };
    song.addEventListener('ended', () => { track = (track + 1) % SONGS.length; playIt(); }); playIt(); const up = setInterval(() => { vol = Math.min(.45, vol + .03); song.volume = vol; if (vol >= .45) clearInterval(up); }, 200);
    btn = document.createElement('button'); btn.id = 'sb-mute'; btn.type = 'button'; btn.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:60;font:600 14px system-ui;padding:8px 12px;border-radius:10px;border:1px solid #bbb;background:rgba(255,255,255,.85);max-width:60vw';
    btn.addEventListener('click', () => { song.muted = !song.muted; label(); }); document.body.appendChild(btn); label(); } catch (e) { } };
  Object.assign(UI, { p, say: p.querySelector('#sb-say'), count: p.querySelector('#sb-count'), go: p.querySelector('#sb-go'), look: p.querySelector('#sb-look'), ready: true, music: () => !!song });
  const stop = e => { e.stopPropagation(); }; for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click']) p.addEventListener(ev, stop);
  UI.go.addEventListener('click', () => { music(); tap(); }); UI.look.addEventListener('click', () => aim(V.view));
}
const countLine = () => { if (!BP) return ''; const ids = Object.keys(PCS), made = ids.filter(id => PCS[id].root).length; return 'Bin ' + done.size + ' of ' + BP.totals.installed_at_end + ' pieces in place (' + made + ' of ' + ids.length + ' made); shelf ' + (PCS.shelf.state === 'staged' ? 'staged' : 'not cut yet') + '.'; };
function tap() { V.taps++; if (!V.ready || V.started || !CRAB.ready || !COL.ready || V.failed) return false; V.started = true; V.tapAt = performance.now(); Q.gen = script(); V.say = 'Step 1 of ' + V.nSteps + ': ' + BP.steps[0].action; return true; }

/* ------------------------------------------------ set-up and the page's frame ------------------------------------------------ */
function init() { T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); DM.hand = new T.Vector3(); DM.handT = new T.Vector3(); DM.dirQ = new T.Quaternion(); DM.dirQT = new T.Quaternion(); }
function setup(sim, scene) {
  V.sim = sim; const b = chooseBench(sim, scene); if (!b) { V.failed = 'no ground for the workbench'; return; }
  V.bench = b; V.byaw = b.yaw; V.bbase = Math.max(b.fh, H(b.ox, b.oz));
  const g = W3.grp = group('store_world', null); W3.bench = group('store_bench', g); W3.bench.position.set(b.ox, V.bbase, b.oz); W3.bench.rotation.y = b.yaw; buildBench(W3.bench);
  { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), tx = .9, tz = -.225; V.benchC = { x: b.ox + tx * c + tz * s, z: b.oz - tx * s + tz * c }; V.benchC3 = new T.Vector3(V.benchC.x, V.bbase, V.benchC.z); }
  SCENE.add(g); g.updateMatrixWorld(true);
  const s = chooseBin(sim, scene); if (!s) { V.failed = 'no open ground for the bin near the workbench'; return; }
  V.siteXZ = { x: s.x, z: s.z }; V.syaw = s.yaw; V.sbase = 0; let hi = -1e9; for (const x of [-.45, 0, .45]) for (const z of [-.8, 0, .8]) { const c = Math.cos(s.yaw), sn = Math.sin(s.yaw); hi = Math.max(hi, H(s.x + x * c + z * sn, s.z - x * sn + z * c)); }
  W3.site = group('store_site', g); W3.site.position.set(s.x, 0, s.z); W3.site.rotation.y = s.yaw; V.sbase = hi + .02; W3.site.updateMatrixWorld(true);
  buildSite(W3.site); FIX.binStones.position.y = V.sbase + .0; for (const o of [FIX.jig, FIX.box, FIX.tray, FIX.saw, ...FIX.bear]) g.add(o);
  buildTools(); buildStock();
  /* the crab in front of its bench; the collector beside it */
  { const c = Math.cos(b.yaw), s2 = Math.sin(b.yaw), W = (x, z) => ({ x: b.ox + x * c + z * s2, z: b.oz - x * s2 + z * c }), cr = W(.9, 1.35), co = W(3.4, .6); V.crabHome = [cr.x, cr.z, b.yaw + PI]; COL.x = co.x; COL.z = co.z; COL.yaw = b.yaw + PI; }
  loadCrab(); loadCollector();
  V.say = 'The crab and the collector will build the stone bin from the blueprint: 11 steps, 25 pieces. The crab\'s tools lie on its workbench.';
  buildUi(); root.LI_STORE.on = true; V.ready = true;
}
function hideCrewCrab(rt, sim) { try { sim.robots.forEach((r, i) => { if (r.kind !== 'crab') return; const n = rt.node(i); if (n && n.visible) { n.visible = false; V.hid++; } }); } catch (e) { ERR('hide', e); } }
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) init(); SCENE = scene || SCENE; V.cam3 = camera3 || V.cam3; V.camArg = cam || V.camArg; V.frames++;
    if (root.LI_DEVSTART) root.LI_DEVSTART.mendCrew(sim);
    if (!BP) { if (!root.LI_STORE_BP_TEXT || !root.LI_BENCH_BP_TEXT || !root.LI_FRAME_BP_TEXT) { V.failed = 'the blueprints did not load'; return; } readBlueprints(); }
    if (!V.crewNodes) { V.crewNodes = new Set(); try { sim.robots.forEach((r, i) => { const n = rt.node(i); if (n) V.crewNodes.add(n); }); } catch (e) { ERR('nodes', e); } }
    if (!V.ready) { if (V.failed || !SCENE) return; try { setup(sim, SCENE); } catch (e) { V.failed = 'set-up: ' + (e && e.message); ERR('setup', e); } if (!V.ready) return; }
    if (W3.grp && SCENE) { let o = W3.grp; while (o.parent) o = o.parent; if (o !== SCENE) { SCENE.add(W3.grp); V.rebuilds++; } }
    hideCrewCrab(rt, sim);
    if (dt > 0) tick(Math.min(.1, dt) * RATE); else tick(0);
    uiFrame();
    if (!V.autoDone && !V.started && CRAB.ready && V.frames > 20) { const now = performance.now(); V.lookT = V.lookT || now; if (now - V.lookT > 900) { V.lookT = now; if (aim('workshop', true)) { V.autoLook = (V.autoLook || 0) + 1; if (V.autoLook >= 5) V.autoDone = true; } } }
  } catch (e) { ERR('frame', e); }
}
function uiFrame() {
  if (!UI.ready) return; let card = false; try { card = !!(root.__gift && root.__gift.card && root.__gift.card()); } catch (e) { card = false; } UI.p.style.display = card ? 'none' : '';
  const say = V.failed ? 'No bin yet: ' + V.failed + '.' : V.say; if (say !== UI.text) { UI.text = say; UI.say.textContent = say; UI.say.className = V.failed ? 'bad' : ''; }
  const c = countLine(); if (c !== UI.countText) { UI.countText = c; UI.count.textContent = c; } UI.go.style.display = V.started || V.failed ? 'none' : ''; UI.go.disabled = !CRAB.ready || !COL.ready;
}
window.addEventListener('pointerdown', e => { if (e.target && e.target.tagName === 'CANVAS') V.autoDone = true; }, true);
{ const prev = root.LI_ROAD && root.LI_ROAD.frame ? root.LI_ROAD : null; root.LI_ROAD = Object.assign({}, prev || { on: false }, { frame: (dt, scene, camera3, cam) => { if (prev) prev.frame(dt, scene, camera3, cam); frame(dt, scene, camera3, cam); }, storeShim: true }); }

/* ------------------------------------------------ for the page test and the pictures ------------------------------------------------ */
function pieceReport(id) { const P = PCS[id], o = { id, state: P.state, centre: null, inScene: false }; if (!P.root) return o; for (let p = P.root; p; p = p.parent) if (p === SCENE) o.inScene = true;
  const bb = new T.Box3().setFromObject(P.root), c = bb.getCenter(new T.Vector3()), l = W3.site.worldToLocal(c.clone()); o.centre = [l.x + BC[0], -l.z + BC[1], l.y - V.sbase]; return o; }
function drawnCount() { const n = {}; if (!SCENE) return n; SCENE.traverse(o => { const m = /^store_(.+)$/.exec(o.name || ''); if (m && PCS[m[1]] && o.isGroup) { let v = true; for (let p = o; p; p = p.parent) if (!p.visible) v = false; if (v) n[m[1]] = (n[m[1]] || 0) + 1; } }); return n; }
root.__store = { clash, ready: () => V.ready, failed: () => V.failed, errs: () => V.errs.slice(), say: () => V.say, countLine, uiText: () => ({ say: UI.text, count: UI.countText }), stepNo: () => V.stepNo, doneSteps: () => V.doneSteps,
  finished: () => V.finished, started: () => V.started, tap, aim, view: () => V.view, bp: () => BP, installed, refusal: () => V.refusal || null, log: () => V.log.slice(),
  drawn: () => { const o = {}; for (const id in PCS) o[id] = pieceReport(id); return o; }, drawnInstalled: () => Object.keys(PCS).filter(id => PCS[id].state === 'installed'), drawnCount,
  states: () => { const o = {}; for (const id in PCS) o[id] = PCS[id].state; return o; }, offcuts: () => OFF.map(o => ({ id: o.id, L: o.L, name: o.o.root.name, inScene: (() => { for (let p = o.o.root; p; p = p.parent) if (p === SCENE) return true; return false; })() })),
  stones: () => ({ tray: V.trayKg, bin: V.binKg, total: V.stoneKg }), kerf: () => V.kerf, cuts: () => V.cuts, readings: () => (V.readings || []).slice(), tools: () => TOOLS.map(k => ({ kind: k, at: TL[k].at })), jigAt: () => FIX.jigAt || 'collector',
  crab: () => ({ x: CRAB.x, z: CRAB.z, ready: CRAB.ready, inScene: (() => { for (let p = CRAB.grp; p; p = p.parent) if (p === SCENE) return true; return false; })(), hidden: V.hid }), collector: () => ({ x: COL.x, z: COL.z, ready: COL.ready, cargo: COL.cargo.size }),
  site: () => ({ bin: V.siteXZ, yaw: V.syaw, base: V.sbase, bench: V.benchC, info: V.binInfo }), jump: () => ({ max: V.jump, what: V.jumpWhat }), resetJump: () => { V.jump = 0; V.jumpWhat = ''; },
  tapInfo: () => ({ taps: V.taps, tapAt: V.tapAt, moveAt: V.moveAt, firstMoveMs: V.tapAt && V.moveAt ? V.moveAt - V.tapAt : null }), simT: () => V.t, rebuilds: () => V.rebuilds, music: () => !!(UI.music && UI.music()),
  step: (dt, n) => { for (let i = 0; i < n; i++) tick(dt); return V.stepNo; }, runTo: (f, max) => { let t = 0; for (; t < (max || 600) && !f(); t += 1 / 30) tick(1 / 30); return t; } };
root.LI_STORE.frame = frame;
})(typeof window !== 'undefined' ? window : globalThis);
