/* THE WORKBENCH TOP BEING BUILT, page layer (The Gift, ?game=gift&level=1&bench=1). Owner, 6 December: "no magic, only physical actions; every piece is accounted for".
   Plan: atlas/blueprints/A_Workbench_Three_Boards.json (+ .svg, README.md). Rules: bench/bench_model.js (written and graded elsewhere; NOT changed here, tests: bench/tests/test_bench.js).
   Loaded only with &bench=1 (one loader line in islands_look.html). Without the flag this file is never fetched and the game is as it was.
   WHAT THIS FILE IS: the page half. It DRIVES the model (create, step in order, installed, offcuts, audit, done) and DRAWS what the model says and the blueprint measures.
     Every size and place comes from the blueprint file (its text is in bench/bench_blueprint.js, made byte for byte by bench/make_blueprint_js.js and checked by the page test);
     the blueprint's axes (x right, y rearward, z up) are turned into the page's (x right, y up, z toward the viewer) in one place: bp().
     A piece is drawn in its place in the bench only when installed() says it is there. The model is asked for each step at the moment the robot's hands have really finished it.
   THE MODEL IN A PAGE: bench_model.js reads the blueprint with require('fs') (node only). It is run UNCHANGED inside a hidden same-origin frame whose require('fs') hands it the
     blueprint text; its exports are then used from here.
   DEVELOPER MODE (&bench=1): a fresh day with the crew working, no tutorial hint, and the player's saved game is never read or written (gift_day.js PREVIEW_FRESH, dev_start.js).
   WHAT THE PLAYER SEES: a bare frame (four legs .10 square x .90 with rails, on anchor plates) beside the camp's old bench; a stock pile (three scaffold boards 2.40 x .225 x .038, one strip
     1.5 x .1 x .022, a block of ten screws); a saw station (two trestles, a clamped hand saw on a swing arm); a tool rack (grip, probe, driver hang on pegs); a card with one green button.
     After the tap ONE crab does the 12 steps. Its tool arm is a boom on its back (the jetty demo's two links) with three heads taken from the rack: the grip (two pad jaws on the
     long edges), the probe (a rod) and the driver (a quill with a socket). 1 probe the four leg heads; 2 saw the five pieces (stock to the saw, the saw swings in and goes through,
     parts staged, offcuts stacked); 3..12 each piece lowered onto its supports, the grip put back, the driver taken, two screws taken from the block and driven down (the driver spins,
     the screw goes into the wood), the grip taken again.
   HONEST (what is simplified):
     The crab is the game's own crab model (the camp's file). It is drawn here by this file on both quality tiers (on the high tier the camp's own crab is hidden while the flag is on,
       so there is one crab on the screen); it is not part of the camp's crew. It walks (the model's own walk clip, turning on the spot). Its two claws stay folded: the boom does the holding.
     The boom is not checked against the crab's own body or against what it carries. Pieces are rigid and are held by their middle; a 1.8 m board is not shown to sag.
     The kerf is drawn 3 mm. The saw's stroke and feed are drawn; the wood fibres are not. A screw is "driven" when it is down; no pilot hole or thread turn is drawn.
     The first screw of a step is in the wood while the model counts both at the end of the step (the model counts per step). The stock, staging, saw and rack lie within the boom's reach of the two
     places the crab stands (at the bench, 2.4 m to the right of the saw); the crab walks between them. The camp's other robots are not told to keep out of the work area.
     SITE (g-bench-2): the camp's old bench stands at the sea end of the robot yard with the yard, the kit and the shore on its other sides, so a clear, level, dry 9 x 5 m patch does not exist within 6 m of it;
       the finder (chooseSite) tries three rule sets, strictest first (clearances to trees, rocks, kit pieces, work sites, the yard's rectangle and the robots' lanes), and takes the bench top's nearest clear spot
       (17 m on the default seed; the first version took 29 m). The page test prints the distance and checks that no bench object overlaps a camp object (clash()).
     SAWING (g-bench-2): step 2 runs hurried (SAWK times the hands' speeds, in steps of 1/60 s), so it takes 38 s of the page's seconds, not 197; the others are as they were.
     Tool changes: each head hangs by a ring on a peg; the hand lifts it off and puts it back; the crab shuffles a little toward the rack for each change.
     The building time is about 3 minutes (177 s on a fast device) at the default speed (&benchrate=N runs it N times faster for tests). */
(function (root) {
'use strict';
root.LI_BENCH = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('bench') !== '1' || Q0.get('road') || Q0.get('garden')) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const SAWK = 4.8;
const RATE = clamp(Number(Q0.get('benchrate') || 1.7), .25, 40), rad = d => d * PI / 180;
const CRAB_HASH = 'bb1ec8a239';
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
let T = null, MAT = null, SCENE = null, M = null, BP = null, ST = null;
const V = { errs: [], notes: [], ready: false, failed: null, t: 0, started: false, tapAt: null, moveAt: null, stepNo: 0, say: '', done: false, cam3: null, camArg: null, frames: 0, jump: 0, jumpWhat: '', reachErr: 0, taps: 0, rebuilds: 0, refusal: null, log: [], view: 'all', hid: 0, ticks: 0 };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };

/* ---------------------------------------------------------------- the model, run unchanged in a hidden frame ---------------------------------------------------------------- */
let ifr = null;
function loadModel() {
  if (ifr) return; ifr = document.createElement('iframe'); ifr.setAttribute('aria-hidden', 'true'); ifr.setAttribute('tabindex', '-1'); ifr.style.cssText = 'position:fixed;left:-9px;top:-9px;width:1px;height:1px;border:0;visibility:hidden;pointer-events:none';
  ifr.srcdoc = '<!doctype html><script>window.module={exports:{}};window.__dirname="/bench";window.require=function(n){if(n==="fs")return{readFileSync:function(){return parent.LI_BENCH_BP_TEXT;}};return{join:function(){return Array.prototype.join.call(arguments,"/");}};};<\/script><script src="bench/bench_model.js"><\/script>';
  document.body.appendChild(ifr);
}
function pollModel() {
  if (M) return true;
  try { const w = ifr && ifr.contentWindow, m = w && w.module && w.module.exports; if (m && m.create && m.step && m.blueprint) { M = m; BP = M.blueprint(); ST = M.create(); return true; } } catch (e) { ERR('model', e); V.failed = 'the rules did not load'; }
  return false;
}

/* ---------------------------------------------------------------- the blueprint, in the page's axes ---------------------------------------------------------------- */
const bp = c => ({ x: c[0], y: c[2], z: -c[1] });   /* blueprint (x right, y rearward, z up) -> page (x right, y up, z toward the viewer = the front of the bench) */
const PCS = {};
function readBlueprint() {
  for (const p of BP.pieces) PCS[p.id] = { id: p.id, kind: p.kind, L: p.LWT_m[0], W: p.LWT_m[1], T: p.LWT_m[2], c: p.centre_m.slice(), rpy: p.roll_pitch_yaw_deg.slice(), screw: p.kind === 'wood screw' };
  V.heads = ['F1', 'F2', 'F3', 'F4'].map(id => ({ x: PCS[id].c[0], y: PCS[id].c[1] }));   /* the four leg heads are where the first four screws bite */
  V.headZ = PCS.batL.c[2] - PCS.batL.T / 2;                                                   /* the legs end where the batten's underside is: 0.900 */
  V.topZ = PCS.board1.c[2] + PCS.board1.T / 2;                                                /* the finished top: 0.960 */
  V.rows = BP.cutting; V.nSteps = BP.steps.length;
  V.timber = BP.pieces.filter(p => p.kind !== 'wood screw').map(p => p.id);
  V.screws = BP.pieces.filter(p => p.kind === 'wood screw').map(p => p.id);
  V.screwsOf = {}; for (const j of BP.joints) { const host = (j.pieces || []).find(id => PCS[id] && !PCS[id].screw); if (host && j.fixing) (V.screwsOf[host] = V.screwsOf[host] || []).push(j.fixing); }
}

/* ---------------------------------------------------------------- paints and the part builder (the jetty demo's way: flat-shaded, one colour per face) ---------------------------------------------------------------- */
const PAL = { iron: 0x3d4144, steel: 0x8f979a, steelD: 0x5c6366, yellow: 0xd9a520, red: 0xb5442e, blue: 0x3f6f9f, green: 0x3f9a4f, cream: 0xd8cfae, rust: 0x8a5230, leg: 0x7b5a3a, legTop: 0xc9a56c, rail: 0x94744c, wood: 0x9a7b55, wood2: 0xb39468, plate: 0x6a6f72,
  scaffold: 0xbfa476, scaffold2: 0xa98c5f, stripe: 0x7d6a4a, pine: 0xe3c791, pine2: 0xd5b67a, fresh: 0xf3e2b8, endOld: 0x8c7650, dark: 0x1d1814, mark: 0x39b04a, block: 0x6e6a60, canvas: 0xd9cfb0, blade: 0xb7c0c4 };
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
/* a timber piece's box: length along x, width along y, thickness along z (the blueprint's own local axes), a faint grain, pale where it was cut */
function woodGeo(L, W, Tk, kind, freshL, freshR) {
  const sg = Math.max(1, Math.round(L / .12)), g = new T.BoxGeometry(L, W, Tk, sg, 1, 1).toNonIndexed(), pos = g.attributes.position, col = new Float32Array(pos.count * 3), k = new T.Color(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), cen = new T.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    let key;
    if (Math.abs(n.x) > .9) key = (n.x > 0 ? freshR : freshL) ? 'fresh' : 'endOld';
    else { const q = hash3(Math.round(cen.x * 8), Math.round(cen.y * 40), Math.round(cen.z * 40)); key = kind === 'pine' ? (q < .5 ? 'pine' : 'pine2') : (Math.abs(n.z) > .9 && q < .22 ? 'stripe' : q < .55 ? 'scaffold' : 'scaffold2'); }
    k.setHex(PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(cen.x * 13), Math.round(cen.y * 77), Math.round(cen.z * 77)) + (n.z > .5 ? .05 : n.z < -.5 ? -.12 : 0);
    for (let v = 0; v < 3; v++) { col[(i + v) * 3] = k.r * j; col[(i + v) * 3 + 1] = k.g * j; col[(i + v) * 3 + 2] = k.b * j; }
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/* a screw standing along y: shaft, thread rings, head and point, all inside its blueprint length (so its box is the blueprint's box) */
function screwGeo(L, d) {
  const a = new Acc(), hh = Math.min(.006, L * .12), r = d / 2, sl = L - hh;
  a.cyl(r, r, sl - .004, 8, 0, L / 2 - hh - (sl - .004) / 2, 0, 'steel'); a.cyl(r * 1.5, r * 1.5, hh, 8, 0, L / 2 - hh / 2, 0, 'steelD'); a.cyl(r, .0006, .004, 8, 0, -L / 2 + .002, 0, 'steel');
  for (let i = 1; i < 7; i++) a.cyl(r * 1.2, r * 1.2, .0022, 8, 0, L / 2 - hh - i * (sl - .01) / 7, 0, 'steelD');
  return a.geometry();
}
/* a timber thing in the page: a group at its centre; the box inside is turned so the blueprint's axes (x, y, z) lie as x, -z, y */
function mkTimber(name, L, W, Tk, kind, fl, fr) {
  const root = new T.Group(); root.name = 'bench_' + name; const m = new T.Mesh(woodGeo(L, W, Tk, kind, fl, fr), MAT); m.rotation.x = -PI / 2; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m);
  const o = { name, root, mesh: m, L, W, T: Tk, kind, fl: !!fl, fr: !!fr, state: 'stock' }; return o;
}
function setLen(o, L, fl, fr) { o.L = L; o.fl = !!fl; o.fr = !!fr; const old = o.mesh.geometry; o.mesh.geometry = woodGeo(L, o.W, o.T, o.kind, o.fl, o.fr); old.dispose(); }

/* ---------------------------------------------------------------- the site in the page's world ---------------------------------------------------------------- */
const H = (x, z) => root.__li.H(x, z);
const GRID = { x0: -5.4, x1: 3.5, z0: -1.1, z1: 3.9 };   /* the work area in the bench's own frame */
function g2w(x, z) { const c = Math.cos(V.yaw), s = Math.sin(V.yaw); return { x: V.ox + x * c + z * s, z: V.oz - x * s + z * c }; }
const gy = (x, z) => { const w = g2w(x, z); return H(w.x, w.z) - V.base; };
function sceneObstacles(scene) {
  const out = []; if (!scene) return out; const m4 = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), s3 = new T.Vector3(), bb = new T.Box3();
  try { scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || /^bench_/.test(o.name)) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, s3); if (hb * s3.y > .5 && rb * s3.x < 9) out.push([v.x, v.z, Math.min(2.5, rb * s3.x * .8), 'inst:' + o.name]); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .5 && r < 7 && bb.min.y > -2 && bb.max.y < 30) out.push([(bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, Math.min(3, r * .85), 'mesh:' + o.name + '/' + o.parent?.name]); } }); } catch (e) { ERR('obstacles', e); }
  return out;
}
/* a place for the bench beside the camp's old bench: open, level, dry ground, clear of the yard (bays, apron, door), of the old bench and of whatever stands in the scene */
function findSite(sim, scene, P) {
  const yard = sim.pl.yard, YP = sim.YP || {}, rect = yard.rect || { left: 6.2, right: 6.8, back: 3.5, front: 4.7 }, ob = YP.bench || { x: yard.x, z: yard.z }, items = (() => { try { return root.__li.world.items(); } catch (e) { return null; } })();
  let F = null; try { F = root.__li.world.camp(); } catch (e) { F = null; }
  const obs = sceneObstacles(scene); if (items) { for (const t of items.trees || []) obs.push([t[0], t[1], 1.4, 'tree']); if (!P.noShrub) for (const t of items.shrubs || []) obs.push([t[0], t[1], .6, 'shrub']); for (const t of items.tents || []) obs.push([t[0], t[1], 3.2, 'tent']); for (const t of items.rocks || []) obs.push([t[0], t[1], 1.4, 'rock']); }
  { const pl = sim.pl || {}; for (const p of pl.pieces || []) obs.push([p.x, p.z, Math.max(p.padR || 0, 3.4), 'piece:' + p.kind]); for (const w of pl.work || []) obs.push([w.x, w.z, 2.6, 'work']); for (const c of pl.clearAll || []) obs.push([c.x, c.z, c.r || 2, c.corridor ? 'corridor' : 'pad']); }   /* the camp kit and the shore work sites are planned, and drawn later: keep off them too */
  const cy = Math.cos(yard.yaw), sy = Math.sin(yard.yaw), toLocal = (x, z) => { const dx = x - yard.x, dz = z - yard.z; return [dx * cy - dz * sy, dx * sy + dz * cy]; };   /* the yard's own frame (camp_start.js toWorld, turned back) */
  const pts = []; for (let x = GRID.x0; x <= GRID.x1 + 1e-6; x += .7) for (let z = GRID.z0; z <= GRID.z1 + 1e-6; z += .7) pts.push([x, z]);
  const feet = V.heads.map(h => [h.x, -h.y]), TC = [V.heads.reduce((q, h) => q + h.x, 0) / V.heads.length, -V.heads.reduce((q, h) => q + h.y, 0) / V.heads.length];   /* TC: the bench top's centre in the bench's frame */
  let best = null; const dbg = V.findInfo = { tried: 0, ground: 0, obs: 0, yard: 0, frame: 0, obstacles: obs.length, level: P.name, dist: null, why: {} };
  const spread = P.spread, fspread = P.fspread, margin = P.margin, ym = P.ym, obR = P.obR;
  /* candidates: every metre round the old bench (the sea is on one side of it), the bench turned 16 ways; the one whose bench TOP is nearest the old bench wins */
  for (let ox = ob.x - 34; ox <= ob.x + 34; ox += P.step) for (let oz = ob.z - 34; oz <= ob.z + 34; oz += P.step) {
    for (let k = 0; k < P.ny; k++) { const yaw = k * 2 * PI / P.ny, c = Math.cos(yaw), s = Math.sin(yaw), W = (x, z) => ({ x: ox + x * c + z * s, z: oz - x * s + z * c });
      const tw = W(TC[0], TC[1]), dOb = hyp(tw.x - ob.x, tw.z - ob.z); if (dOb > 36 || (best && dOb > best.sc)) continue;
      const why = r => { const b = dOb < 8 ? '<8' : dOb < 12 ? '<12' : '<16'; const o = dbg.why[b] || (dbg.why[b] = {}); o[r] = (o[r] || 0) + 1; }; dbg.tried++;
      if (H(ox, oz) < 1.0) { why('sea'); continue; }
      let lo = 1e9, hi = -1e9, bad = false;
      for (const p of pts) { const w = W(p[0], p[1]), h = H(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (lo < 1.0 || hi - lo > spread) { bad = true; dbg.ground++; why(lo < 1.0 ? 'sea' : 'slope'); break; } }
      if (bad) continue;
      for (const p of pts) { const w = W(p[0], p[1]), l = toLocal(w.x, w.z);
        if (Math.max(-rect.left - ym - l[0], 0, l[0] - rect.right - ym) === 0 && Math.max(-rect.back - ym - l[1], 0, l[1] - rect.front - ym) === 0) { bad = true; dbg.yard++; why('yard'); break; }
        if (hyp(w.x - ob.x, w.z - ob.z) < obR) { bad = true; dbg.yard++; why('oldbench'); break; } if (F && hyp(w.x - F.x, w.z - F.z) < 3.5) { bad = true; dbg.yard++; why('fire'); break; }
        for (const o of obs) if (hyp(o[0] - w.x, o[1] - w.z) < o[2] + margin) { bad = true; dbg.obs++; why(String(o[3]).replace(/[0-9]+/g, '')); break; } if (bad) break; }
      if (bad) continue;
      let fl = 1e9, fh = -1e9; for (const f of feet) { const w = W(f[0], f[1]), h = H(w.x, w.z); fl = Math.min(fl, h); fh = Math.max(fh, h); } if (fh - fl > fspread) { dbg.frame++; why('feet'); continue; }
      const toOb = Math.atan2(ob.x - tw.x, ob.z - tw.z), face = .6 * (1 - Math.cos(wrap(yaw - toOb))), sc = (hi - lo) * 3 + (fh - fl) * 6 + dOb + face;
      if (!best || sc < best.sc) best = { sc, ox, oz, yaw, lo, hi, fl, fh, dOb };
    } }
  if (best) dbg.dist = best.dOb;
  return best;
}

const REACH = 6;   /* the bench top's centre should stand within this many metres of the camp's old bench */
const LADDER = [{ name: 'strict', spread: .55, fspread: .16, margin: .7, ym: 1.8, obR: 2.6, noShrub: false, step: 1, ny: 16 }, { name: 'close', spread: .7, fspread: .2, margin: .45, ym: 1.4, obR: 2.3, noShrub: true, step: 1, ny: 16 }];
/* the strict rules first; if the bench top would stand further than REACH from the old bench, the next, tighter rules (still clear of every planned and drawn object, the yard, the robots' lanes and the sea); the nearest wins, the stricter on a near tie */
function chooseSite(sim, scene) {
  const alts = []; let pick = null;
  for (const P of LADDER) { const s = findSite(sim, scene, P); alts.push({ level: P.name, dist: s ? +s.dOb.toFixed(2) : null }); if (s && (!pick || s.dOb < pick.dOb - 2)) pick = s; if (s && s.dOb <= REACH) break; }
  if (pick && V.findInfo) { V.findInfo.alts = alts; V.findInfo.dist = pick.dOb; V.findInfo.reach = REACH; } return pick;
}

/* ---------------------------------------------------------------- the layout, in the bench's own frame (x right, y up from the base, z toward the viewer) ---------------------------------------------------------------- */
const L3 = {
  RACK: { x: 2.8, y: 1.22, z: { grip: 1.1, probe: 1.5, driver: 1.9 } }, BLOCK: { x: 2.25, z: .55, h: .9 },
  W: [0.9, 1.4], LC: [-1.4, 1.4], START: [2.0, 3.1],
  SAW: { x: -3.5, z: 1.8, bed: .75, post: -4.5 }, PILE: { x: -1.4, z: -.65, bear: .1 },
  STAGE: { bx: -.75, bz: [2.62, 2.89, 3.16], batX: .65, batZ: [2.62, 2.89], bear: .08 }, OFFS: { x: -2.9, z: 3.0, bear: .08, scrapX: -2.2 }
};
const GRIP = .16, JAW_T = .02, JAW_OPEN = .04, Q_BASE = .13;   /* the piece's centre hangs GRIP below the grip's wrist (as the jetty claw); jaws; the driver's body below its wrist */
const BM = { MOUNT: [0, .62, -.16], LB: 1.3 };                 /* the boom's foot on the crab's back (crab units: x right, y up, z forward), and its two equal links in metres */
const TLS = ['grip', 'probe', 'driver'];
const W3 = { grp: null }, FIX = {}, PC = {}, STOCK = {}, OFF = [], TL = {}, DM = { hand: null, handT: null, v: 1.25, jaw: 1, jawT: 1, jawW: .225, quill: .09, quillT: .09, qv: .3, spin: 0, spinV: 0, yaw: 0, yawT: 0, held: null, tool: null, stow: true, screw: null };
const CRAB = { grp: null, model: null, mixer: null, walk: null, act: null, x: 0, z: 0, y: 0, yaw: PI, go: false, tx: 0, tz: 0, tyaw: PI, walking: false, ks: 1.6, ready: false, wait: false, hasYaw: false };
const BOOM = { base: null, l1: null, el: null, l2: null, wr: null, wrist: null, M: null, E: null };

/* ---------------------------------------------------------------- building the fixed things ---------------------------------------------------------------- */
function buildFrame(g) {
  const xs = [...new Set(V.heads.map(h => h.x))].sort((a, b) => a - b), zs = [...new Set(V.heads.map(h => -h.y))].sort((a, b) => a - b), y0 = Math.max(...V.heads.map(h => gy(h.x, -h.y)));
  FIX.frame = part('bench_frame', a => {
    V.heads.forEach(h => { const X = h.x, Z = -h.y, f = gy(X, Z), hh = V.headZ - f; a.box(.1, hh, .1, X, f + hh / 2, Z, (c, n) => n.y > .5 ? 'legTop' : 'leg'); a.box(.24, .012, .24, X, f + .006, Z, 'plate');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.cyl(.013, .013, .014, 6, X + sx * .09, f + .018, Z + sz * .09, 'steelD'); });
    for (const yy of [.3, .78]) { for (const z of zs) a.box(xs[1] - xs[0] - .1, .07, .04, (xs[0] + xs[1]) / 2, y0 + yy, z, 'rail'); for (const x of xs) a.box(.04, .07, zs[1] - zs[0] - .1, x, y0 + yy, (zs[0] + zs[1]) / 2, 'rail'); }
    a.box(xs[1] - xs[0] - .1, .05, .03, (xs[0] + xs[1]) / 2, y0 + .54, zs[1], 'rail', 0, 0, .5);   /* a brace across the front */
  }); g.add(FIX.frame);
  FIX.marks = {}; V.heads.forEach((h, i) => { const m = part('bench_headmark', a => a.cyl(.032, .032, .003, 12, 0, 0, 0, 'mark')); m.position.set(h.x, V.headZ + .0022, -h.y); m.visible = false; g.add(m); FIX.marks[i] = m; });
}
function buildRack(g) {
  const R = L3.RACK, gb = gy(R.x, 1.5);
  FIX.rack = part('bench_rack', a => {
    for (const z of [.82, 2.18]) a.box(.07, R.y + .12 - gb, .07, R.x, gb + (R.y + .12 - gb) / 2, z, 'wood'); a.box(.06, .06, 1.5, R.x, R.y + .09, 1.5, 'wood2');
    for (const k of TLS) { const z = R.z[k], px = R.x - .13; a.cyl(.016, .016, .22, 8, px + .0, R.y, z, 'steelD', 'x'); a.box(.04, .04, .04, R.x - .03, R.y + .09, z, k === 'grip' ? 'yellow' : k === 'probe' ? 'red' : 'blue'); a.box(.05, .02, .2, R.x - .02, R.y + .115, z, k === 'grip' ? 'yellow' : k === 'probe' ? 'red' : 'blue'); }
    a.box(.5, .02, 1.2, R.x - .1, gb + .01, 1.5, 'canvas');
  }); g.add(FIX.rack);
}
function pegOf(k) { const R = L3.RACK; return { x: R.x - .13, y: R.y, z: R.z[k] }; }
function buildBlock(g) {
  const B = L3.BLOCK, f = gy(B.x, B.z), top = f + B.h; V.blockTop = top + .05; V.holes = [];
  FIX.block = part('bench_screwblock', a => {
    a.box(.5, .04, .3, B.x, top - .02, B.z, 'wood2'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(.04, B.h - .04, .04, B.x + sx * .22, f + (B.h - .04) / 2, B.z + sz * .12, 'wood');
    a.box(.34, .05, .15, B.x, top + .025, B.z, 'block');
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const x = B.x + (i - 2) * .06, z = B.z + (r ? .035 : -.035); V.holes.push({ x, z }); a.cyl(.009, .009, .003, 8, x, top + .0515, z, 'dark'); }
  }); g.add(FIX.block);
}
function buildSaw(g) {
  const S = L3.SAW, gb = gy(S.x, S.z - .5); V.bedTop = gb + S.bed; V.sawY = gb;
  FIX.saw = part('bench_saw_station', a => {
    for (const zt of [S.z - 1.35, S.z + .25]) { const gz = gy(S.x, zt); a.box(.56, .06, .34, S.x, gz + S.bed - .09, zt, 'wood2'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(.05, S.bed - .1, .05, S.x + sx * .2, gz + (S.bed - .1) / 2, zt + sz * .12, 'wood', sz * .18, 0, sx * .12); a.box(.5, .04, .04, S.x, gz + .28, zt, 'wood'); }
    for (const sx of [-1, 1]) a.box(.04, .04, 3.0, S.x + sx * .045, V.bedTop - .02, S.z + .1, 'rail');   /* the two bed rails the stock lies on */
    const pg = gy(S.post, S.z); a.box(.1, 1.45, .1, S.post, pg + .725, S.z, 'wood'); a.box(.3, .04, .3, S.post, pg + .02, S.z, 'plate');
    a.box(.14, .22, .06, S.post + .03, pg + .55, S.z, 'iron'); a.box(.04, .22, .14, S.post, pg + .55, S.z + .04, 'iron');   /* the clamp that holds the post */
  }); g.add(FIX.saw);
  const arm = FIX.sawArm = group('bench_saw_arm', g); arm.position.set(S.post, V.sawY + 1.38, S.z);
  arm.add(part('bench_saw_arm_bar', a => { a.box(S.x - S.post + .2, .06, .07, (S.x - S.post + .2) / 2, 0, 0, 'steelD'); a.cyl(.07, .07, .08, 10, 0, 0, 0, 'iron'); }));
  const car = FIX.sawCar = group('bench_saw_carriage', arm); car.add(part('bench_saw_car', a => { a.box(.14, .06, .1, 0, -.06, 0, 'yellow'); for (const sx of [-.1, .1]) a.cyl(.012, .012, .5, 6, sx, -.31, 0, 'steel'); a.box(.5, .1, .006, 0, -.58, 0, 'blade'); a.box(.5, .016, .008, 0, -.636, 0, 'steelD'); a.box(.12, .12, .05, .34, -.58, 0, 'wood'); }));
  FIX.sawBlade = car;
}
function buildPile(g) {
  const P = L3.PILE, f = gy(P.x, P.z), by = f + P.bear; FIX.pile = part('bench_pile_bearers', a => { for (const sx of [-1, 1]) a.box(.1, P.bear, .4, P.x + sx * 1.0, f + P.bear / 2, P.z, 'wood'); }); g.add(FIX.pile);
  const rows = V.rows.slice().reverse(); let y = by;   /* bottom to top: the last cut first, so the first to be cut lies on top */
  rows.forEach((r, i) => { const L = r.stock_LWT[0], W = r.stock_LWT[1], Tk = r.stock_LWT[2], o = mkTimber(r.stock_id, L, W, Tk, /strip/.test(r.stock_id) ? 'pine' : 'scaffold', false, false); o.row = r; o.sid = r.stock_id; o.cuts = 0;
    o.root.position.set(P.x + (i % 2 ? .03 : -.02), y + Tk / 2, P.z + (i - 1.5) * .012); o.root.rotation.y = (i % 2 ? .012 : -.01); y += Tk; g.add(o.root); o.state = 'pile'; STOCK[o.sid] = o; });
}
function buildStaging(g) {
  const S = L3.STAGE, O = L3.OFFS; V.stageTop = 0;
  const f = gy(S.bx, S.bz[1]); FIX.stage = part('bench_staging', a => {
    for (const x of [S.bx - .85, S.bx + .85]) a.box(.08, S.bear, 1.0, x, f + S.bear / 2, S.bz[1], 'wood');
    const fb = gy(S.batX, S.batZ[0]); for (const x of [S.batX - .25, S.batX + .25]) a.box(.08, S.bear, .6, x, fb + S.bear / 2, (S.batZ[0] + S.batZ[1]) / 2, 'wood');
    const fo = gy(O.x, O.z); for (const x of [O.x - .22, O.x + .22]) a.box(.08, O.bear, .4, x, fo + O.bear / 2, O.z, 'wood'); a.box(.12, O.bear, .3, O.scrapX, fo + O.bear / 2, O.z, 'wood');
  }); g.add(FIX.stage); V.stageF = f; V.stageFB = gy(S.batX, S.batZ[0]); V.offF = gy(O.x, O.z);
}
function buildTools(g) {
  const mk = (k, f) => { const t = group('bench_tool_' + k, g); t.add(part('bench_tool_' + k + '_body', a => { a.cyl(.04, .04, .02, 10, 0, 0, 0, 'iron', 'x'); a.cyl(.045, .045, .014, 10, 0, -.04, 0, k === 'grip' ? 'yellow' : k === 'probe' ? 'red' : 'blue'); f(a, t); })); TL[k] = { kind: k, grp: t, at: 'rack' }; return t; };
  const gt = mk('grip', a => { a.cyl(.035, .035, .06, 8, 0, -.07, 0, 'iron'); a.box(.3, .05, .1, 0, -.1, 0, 'iron'); a.box(.3, .054, .06, 0, -.1, 0, 'yellow'); });
  gt.userData.jaws = [-1, 1].map(sz => { const j = part('bench_grip_jaw', a => { a.box(.26, .13, JAW_T, 0, -.155, 0, 'iron'); a.box(.264, .016, JAW_T + .004, 0, -.095, 0, 'yellow'); a.box(.24, .03, JAW_T + .006, 0, -.215, 0, 'steelD'); }); j.userData.sz = sz; gt.add(j); return j; });
  mk('probe', a => { a.cyl(.016, .016, .3, 8, 0, -.2, 0, 'steel'); a.cyl(.026, .026, .03, 8, 0, -.12, 0, 'yellow'); a.cyl(.016, .004, .06, 8, 0, -.37, 0, 'steel'); a.cyl(.012, .012, .02, 8, 0, -.4, 0, 'red'); });
  const dt = mk('driver', a => { a.cyl(.03, .03, .08, 8, 0, -.07, 0, 'iron'); a.cyl(.036, .036, .02, 8, 0, -.115, 0, 'yellow'); });
  const q = dt.userData.quill = group('bench_driver_quill', dt); q.add(part('bench_driver_shaft', a => a.cyl(.011, .011, 1, 8, 0, -.5, 0, 'steel'))); const sk = dt.userData.sock = group('bench_driver_socket', q);
  sk.add(part('bench_driver_sock', a => { a.cyl(.028, .028, .026, 8, 0, -.011, 0, 'iron'); a.cyl(.03, .03, .008, 8, 0, .004, 0, 'yellow'); a.box(.012, .02, .012, .03, -.01, 0, 'yellow'); }));
  for (const k of TLS) { const p = pegOf(k); TL[k].grp.position.set(p.x, p.y, p.z); }
}
function buildBoom(g) {
  const u = BOOM, mk = (n, f) => { const m = part('bench_boom_' + n, f); g.add(m); return m; };
  u.base = mk('base', a => { a.cyl(.13, .16, .1, 10, 0, -.06, 0, 'iron'); a.cyl(.1, .1, .1, 10, 0, .01, 0, 'rust'); }); u.l1 = mk('l1', a => { a.box(.13, .12, 1, 0, 0, .5, 'cream'); a.box(.138, .128, .16, 0, 0, .3, 'blue'); });
  u.el = mk('el', a => a.cyl(.075, .075, .15, 10, 0, 0, 0, 'rust', 'x')); u.l2 = mk('l2', a => { a.box(.11, .105, 1, 0, 0, .5, 'cream'); a.box(.118, .113, .12, 0, 0, .94, 'yellow'); }); u.wr = mk('wr', a => a.cyl(.055, .055, .07, 8, 0, .02, 0, 'iron'));
  u.wrist = new T.Vector3(); u.M = new T.Vector3(); u.E = new T.Vector3();
}
const _look = { v: null };
/* g-bench-3: the boom's mount, a post on the crab's back (a child of the crab, so it is carried, turned and walked with it); its top is where the shoulder's foot sits */
function buildMount(cg) { const k = CRAB.ks, x = BM.MOUNT[0] * k, z = BM.MOUNT[2] * k, top = BM.MOUNT[1] * k - .11, bot = .36 * k;
  const m = BOOM.mount = part('bench_boom_mount', a => { a.cyl(.07, .09, top - bot, 10, x, (top + bot) / 2, z, 'iron'); a.cyl(.15, .15, .03, 12, x, top - .015, z, 'steelD'); a.cyl(.12, .14, .04, 10, x, bot + .02, z, 'steelD'); });
  m.userData.top = top; m.userData.x = x; m.userData.z = z; cg.add(m); }
function span(m, A, B) { m.position.copy(A); const d = B.distanceTo(A); if (d < 1e-5) { m.visible = false; return; } m.visible = true; const par = m.parent; if (par) par.updateMatrixWorld(true); const w = _look.v || (_look.v = new T.Vector3()); w.copy(B); if (par) par.localToWorld(w); m.lookAt(w); m.scale.z = d; }
/* a unit-length part along +z from A to B, both in the bench's frame. g-bench-3: Object3D.lookAt takes a WORLD point; the bench's frame is turned (V.yaw) and moved, so the old lookAt(B) aimed each link at the wrong
   place and the two links and the head came apart on the screen (owner, iPad, 7 Dec: "the arm's not connected"). B is now turned into world space first. */

/* ---------------------------------------------------------------- the pieces: screws in their block, timber when it is cut ---------------------------------------------------------------- */
function buildScrews(g) {
  V.screws.forEach((id, i) => { const P = PCS[id], h = V.holes[i], root = new T.Group(); root.name = 'bench_' + id; const m = new T.Mesh(screwGeo(P.L, P.W), MAT); m.castShadow = true; m.frustumCulled = false; root.add(m);
    root.position.set(h.x, V.blockTop + P.L / 2 - .014, h.z); g.add(root); PC[id] = { id, root, mesh: m, L: P.L, W: P.W, T: P.T, state: 'block', screw: true, hole: i }; });
  for (const id of V.timber) PC[id] = { id, root: null, state: 'stock', L: PCS[id].L, W: PCS[id].W, T: PCS[id].T };
}
const finalPose = id => { const P = PCS[id], c = bp(P.c); return { x: c.x, y: c.y, z: c.z, yaw: rad(P.rpy[2]) }; };
function placeFinal(P) { const f = finalPose(P.id); P.root.position.set(f.x, f.y, f.z); P.root.rotation.set(0, P.screw ? 0 : f.yaw, 0); P.state = 'installed'; }

/* ---------------------------------------------------------------- the crab: the camp's own crab file, drawn by this file ---------------------------------------------------------------- */
function loadCrab() {
  if (CRAB.wait) return; CRAB.wait = true;
  const done = () => { try { if (CRAB.model) return; const b64 = root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]; if (!b64 || !T.GLTFLoader) { V.failed = 'the crab model file did not load'; return; } const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    new T.GLTFLoader().parse(buf.buffer, '', gl => { const m = gl.scene; m.name = 'bench_crab_model'; m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material && o.material.name === 'Glow') { o.material = o.material.clone(); if (o.material.emissive) o.material.emissive.setRGB(0, 0, 0); o.material.emissiveIntensity = 0; } });
      m.scale.setScalar(CRAB.ks); const g = CRAB.grp = new T.Group(); g.name = 'bench_crab'; g.add(m); CRAB.model = m; W3.grp.add(g); CRAB.mixer = new T.AnimationMixer(m); const clip = (gl.animations || []).find(c => c.name === 'walk'); if (clip) { CRAB.act = CRAB.mixer.clipAction(clip); CRAB.act.play(); CRAB.act.paused = false; CRAB.mixer.update(0); }
      buildMount(g); CRAB.x = L3.START[0]; CRAB.z = L3.START[1]; CRAB.yaw = PI; CRAB.ready = true; poseCrab(); }, e => { V.failed = 'the crab model did not parse'; ERR('crab', e); }); } catch (e) { ERR('crab', e); V.failed = 'the crab model did not load'; } };
  if (root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[CRAB_HASH]) { done(); return; }
  const s = document.createElement('script'); s.src = '../assets/collector/world_robots/robot_' + CRAB_HASH + '_live.js'; s.onload = done; s.onerror = () => { V.failed = 'the crab model file is missing'; }; document.head.appendChild(s);
}
function poseCrab() { if (!CRAB.grp) return; CRAB.y = gy(CRAB.x, CRAB.z) + .02; CRAB.grp.position.set(CRAB.x, CRAB.y, CRAB.z); CRAB.grp.rotation.y = CRAB.yaw; }
function crabArrived() { return !CRAB.go; }
function crabStep(dt) {
  CRAB.walking = false; if (!CRAB.go) return;
  const dx = CRAB.tx - CRAB.x, dz = CRAB.tz - CRAB.z, d = hyp(dx, dz);
  if (d > .03) { const want = Math.atan2(dx, dz), da = wrap(want - CRAB.yaw); CRAB.walking = true; if (Math.abs(da) > .12) { CRAB.yaw += clamp(da, -1.7 * dt, 1.7 * dt); }
    else { CRAB.yaw += clamp(da, -1.7 * dt, 1.7 * dt); const ds = Math.min(d, .85 * dt); CRAB.x += Math.sin(CRAB.yaw) * ds; CRAB.z += Math.cos(CRAB.yaw) * ds; } }
  else { const da = wrap(CRAB.tyaw - CRAB.yaw); if (Math.abs(da) > .01) { CRAB.walking = true; CRAB.yaw += clamp(da, -1.7 * dt, 1.7 * dt); } else { CRAB.yaw = CRAB.tyaw; CRAB.go = false; } }
  if (CRAB.walking && CRAB.mixer) CRAB.mixer.update(dt * 1.6);
}

/* ---------------------------------------------------------------- the boom: a hand point is commanded; two links follow (the jetty demo's boom) ---------------------------------------------------------------- */
function mountPos(out) { const k = CRAB.ks, s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw), mx = BM.MOUNT[0] * k, mz = BM.MOUNT[2] * k; return out.set(CRAB.x + mz * s + mx * c, CRAB.y + BM.MOUNT[1] * k, CRAB.z + mz * c - mx * s); }
function stowPoint(out) { mountPos(out); const s = Math.sin(CRAB.yaw), c = Math.cos(CRAB.yaw); out.x += s * .95; out.z += c * .95; out.y += .62; return out; }
const _tmp = { m: null, v: null };
function tickHand(dt) {
  const D = DM; if (!_tmp.m) { _tmp.m = new T.Vector3(); _tmp.v = new T.Vector3(); }
  if (D.stow) stowPoint(D.handT);
  const dx = D.handT.x - D.hand.x, dy = D.handT.y - D.hand.y, dz = D.handT.z - D.hand.z, dl = hyp(dx, dy, dz), sv = D.v * dt; if (dl <= sv) D.hand.copy(D.handT); else { D.hand.x += dx * sv / dl; D.hand.y += dy * sv / dl; D.hand.z += dz * sv / dl; }
  D.yaw = toward(D.yaw, D.yawT, 3.2 * dt); D.jaw = toward(D.jaw, D.jawT, 1.6 * dt); D.quill = toward(D.quill, D.quillT, D.qv * dt); D.spin += D.spinV * dt;
}
function poseBoom() {
  const u = BOOM, D = DM, M0 = mountPos(u.M), L = BM.LB, hx = D.hand.x - M0.x, hz = D.hand.z - M0.z, r = hyp(hx, hz), hy = D.hand.y - M0.y; let d = hyp(r, hy); const raw = d; d = clamp(d, .45, 2 * L - .01);
  const psi = Math.atan2(hx, hz), a1 = Math.atan2(hy, r) + Math.acos(clamp(d / (2 * L), -1, 1)), s = Math.sin(psi), c = Math.cos(psi), E = u.E.set(M0.x + s * Math.cos(a1) * L, M0.y + Math.sin(a1) * L, M0.z + c * Math.cos(a1) * L);
  const dir = _tmp.v.set(D.hand.x - E.x, D.hand.y - E.y, D.hand.z - E.z); const dl = dir.length(); if (dl > 1e-6) dir.multiplyScalar(1 / dl); const W = u.wrist.set(E.x + dir.x * L, E.y + dir.y * L, E.z + dir.z * L);
  V.reachErr = Math.max(0, raw - (2 * L - .01)); u.base.position.copy(M0); u.base.rotation.y = psi; span(u.l1, M0, E); u.el.position.copy(E); u.el.rotation.set(0, psi, 0); span(u.l2, E, W); u.wr.position.copy(W);
  /* the heads: a head is where the hand is, hanging; the piece it holds hangs below the grip */
  for (const k of TLS) { const t = TL[k]; if (t.at === 'hand') { t.grp.position.copy(W); t.grp.rotation.y = D.yaw; } else { const p = pegOf(k); t.grp.position.set(p.x, p.y, p.z); t.grp.rotation.y = 0; } }
  const gt = TL.grip.grp; for (const j of gt.userData.jaws) j.position.z = j.userData.sz * (D.jawW / 2 + JAW_T / 2 + JAW_OPEN * D.jaw);
  const dt = TL.driver.grp.userData; dt.quill.position.y = -(Q_BASE + D.quill); dt.quill.children[0].scale.y = Math.max(.01, Q_BASE + D.quill - .12); dt.quill.children[0].position.y = -.06; dt.sock.position.y = 0; dt.sock.rotation.y = D.spin; dt.quill.children[0].rotation.y = D.spin;
  const P = D.held; if (P && P.root) { P.root.position.set(W.x, W.y - GRIP, W.z); P.root.rotation.y = D.yaw; }
  const S = D.screw; if (S) { const top = W.y - Q_BASE - D.quill - .004; S.root.position.set(W.x, top - S.L / 2, W.z); S.root.rotation.y = D.spin; }
}

/* ---------------------------------------------------------------- the script: a generator of physical acts; each act waits until it has really happened ---------------------------------------------------------------- */
const Q = { gen: null, wait: null };
const until = f => ({ f });
const handAt = () => { const D = DM; return hyp(D.hand.x - D.handT.x, D.hand.y - D.handT.y, D.hand.z - D.handT.z) < 1e-4; };
function* wait(s) { let t = 0; yield until(dt => (t += dt) >= s); }
function* hand(p, v) { const D = DM; D.stow = false; D.handT.set(p.x, p.y, p.z); D.v = v || 1.25; yield until(handAt); }
function* handStow() { DM.stow = true; DM.v = 1.4; yield until(() => { const D = DM; return hyp(D.hand.x - D.handT.x, D.hand.y - D.handT.y, D.hand.z - D.handT.z) < .02; }); }
function* yawTo(a) { const D = DM; D.yawT = a; yield until(() => D.yaw === D.yawT); }
const nearYaw = (cur, want) => cur + wrap(want - cur);   /* the short way round to an angle (a turn of 2 pi is the same pose) */
function* walk(x, z, yaw) { yield* handStow(); CRAB.go = true; CRAB.tx = x; CRAB.tz = z; CRAB.tyaw = yaw === undefined ? CRAB.yaw : yaw; yield until(crabArrived); }
function* swapTool(kind) {
  const D = DM; if (D.tool === kind) return;
  if (D.tool) { /* put this one back on its peg: the ring goes over the peg, the hand lets go */
    const k = D.tool, p = pegOf(k); yield* yawTo(0); yield* hand({ x: p.x - .3, y: p.y + .14, z: p.z }); yield* hand({ x: p.x, y: p.y + .14, z: p.z }, .6); yield* hand({ x: p.x, y: p.y, z: p.z }, .35); TL[k].at = 'rack'; D.tool = null; yield* hand({ x: p.x - .3, y: p.y, z: p.z }, .7); }
  if (!kind) return; const p = pegOf(kind); yield* hand({ x: p.x - .3, y: p.y, z: p.z }); yield* hand({ x: p.x, y: p.y, z: p.z }, .6); TL[kind].at = 'hand'; D.tool = kind; yield* hand({ x: p.x, y: p.y + .14, z: p.z }, .35); yield* hand({ x: p.x - .3, y: p.y + .14, z: p.z }, .7);
}
function* changeTool(kind) { if (DM.tool === kind) return; const W = CRAB.stand; yield* walk(W[0] + .4, W[1], PI); yield* swapTool(kind); yield* walk(W[0], W[1], PI); }   /* the crab shuffles a little toward the rack, the hand does the change, the crab comes back */
/* hold a piece: the grip is open for its width, the hand comes down over its middle, the jaws close, it is lifted */
function* takePiece(P, c, yaw, lift) {
  const D = DM; D.jawW = P.W; yield* yawTo(nearYaw(D.yaw, yaw)); D.jawT = 1; yield* hand({ x: c.x, y: c.y + GRIP + .32, z: c.z }); yield* hand({ x: c.x, y: c.y + GRIP, z: c.z }, .5);
  D.jawT = 0; yield until(() => D.jaw <= 0); D.held = P; P.state = 'grip'; yield* wait(.25); yield* hand({ x: c.x, y: c.y + GRIP + (lift || .45), z: c.z }, .8);
}
/* carry the held piece high over to a place, turn it, lower it level */
function* carryTo(P, c, yaw, hover) {
  const D = DM, yy = Math.max(hover || 1.5, c.y + GRIP + .5); yield* hand({ x: D.hand.x, y: yy, z: D.hand.z }, .9); D.yawT = nearYaw(D.yaw, yaw); yield* hand({ x: c.x, y: yy, z: c.z }, 1.2); yield until(() => D.yaw === D.yawT);
  yield* hand({ x: c.x, y: c.y + GRIP + .06, z: c.z }, .8); yield* hand({ x: c.x, y: c.y + GRIP, z: c.z }, .3);
}
function* letGo(P) { const D = DM; yield* wait(.3); D.jawT = 1; yield until(() => D.jaw >= 1); D.held = null; yield* wait(.15); }
const STEPS = ['', 'The crab checks the four leg tops with a probe.', 'The crab saws the wood to size. It stacks the offcuts.', 'The crab lowers the left batten on its two legs.', 'The crab drives two screws into the left batten.', 'The crab lowers the right batten on its two legs.', 'The crab drives two screws into the right batten.',
  'The crab lowers the front board on the battens.', 'The crab drives two screws into the front board.', 'The crab lowers the middle board on the battens.', 'The crab drives two screws into the middle board.', 'The crab lowers the back board on the battens.', 'The crab drives two screws into the back board.'];
function* doStep(n, body, view) {
  V.stepNo = n; V.say = 'Step ' + n + ' of ' + V.nSteps + ': ' + STEPS[n]; if (view) aim(view, true);
  let did = false; const commit = () => { if (did) return; did = true; const r = M.step(ST, n); V.log.push({ n, ok: r.ok, t: +V.t.toFixed(1), installed: M.installed(ST).length, offcuts: M.offcuts(ST).length });   /* the model is asked at the moment the hands have finished */
    if (!r.ok) { V.refusal = r; V.say = 'The crab stopped. ' + r.why; Q.gen = null; } };
  yield* body(commit); commit();
}

/* ---- step 1: the probe on each leg head ---- */
function* probeHeads(commit) {
  yield* changeTool('probe'); const hz = V.headZ, PL = .40;
  for (let i = 0; i < V.heads.length; i++) { const h = V.heads[i], x = h.x, z = -h.y;
    yield* hand({ x, y: hz + PL + .3, z }); yield* hand({ x, y: hz + PL + .04, z }, .5); yield* hand({ x, y: hz + PL, z }, .12); yield* wait(.55); FIX.marks[i].visible = true; yield* hand({ x, y: hz + PL + .3, z }, .6); }
  yield* handStow(); commit();
}
/* ---- step 2: the saw ---- */
function* sawPass(S) {
  const arm = FIX.sawArm, car = FIX.sawCar, SW = L3.SAW; let t = 0; const T0 = 2.6;
  yield until(dt => { t += dt; arm.rotation.y = toward(arm.rotation.y, 0, 2.5 * dt); return arm.rotation.y === 0; });   /* the arm swings in over the stock */
  const armLen = SW.x - SW.post; car.position.set(armLen, .07, 0);
  t = 0; yield until(dt => { t += dt; const f = Math.min(1, t / T0), stroke = Math.sin(t * 9) * .17; car.position.x = armLen + stroke; car.position.y = .07 - f * .06; return f >= 1; });
  yield* wait(.15); return;
}
function* sawBack() { const arm = FIX.sawArm, car = FIX.sawCar; let up = 0; yield until(dt => { up += dt; car.position.y = toward(car.position.y, .07, .5 * dt); car.position.x = toward(car.position.x, SAWLEN(), .5 * dt); return car.position.y >= .07 - 1e-6; }); yield until(dt => { arm.rotation.y = toward(arm.rotation.y, PI / 2, 2.5 * dt); return arm.rotation.y === PI / 2; }); }
const SAWLEN = () => L3.SAW.x - L3.SAW.post;
const BEDYAW = -PI / 2, BEDU = { x: Math.cos(-PI / 2), z: -Math.sin(-PI / 2) };   /* a stock piece lies on the bed with its length along +z (its own x runs toward the front) */
function bedC(S, e0z) { return { x: L3.SAW.x, y: V.bedTop + S.T / 2, z: e0z + S.L / 2 }; }
function* layOnBed(S, e0z) {   /* the grip has the piece: set it on the bed so that its left end (the end nearer the pile's start) is at e0z */
  yield* carryTo(S, bedC(S, e0z), BEDYAW, 1.3); yield* wait(.2); yield* letGo(S); S.state = 'bed'; S.root.position.set(L3.SAW.x, V.bedTop + S.T / 2, e0z + S.L / 2); S.root.rotation.y = BEDYAW; yield* hand({ x: L3.SAW.x, y: V.bedTop + S.T + GRIP + .6, z: e0z + S.L / 2 }, .9);
}
function pieceKind(row) { return /strip/.test(row.stock_id) ? 'pine' : 'scaffold'; }
function stageSlot(id) {   /* where a cut piece waits until it is wanted: boards side by side across two bearers, battens on their own two */
  const S = L3.STAGE, i = ['board1', 'board2', 'board3'].indexOf(id);
  if (i >= 0) { const t = PCS[id]; return { x: S.bx, y: V.stageF + S.bear + t.T / 2, z: S.bz[i], yaw: 0 }; }
  const j = ['batL', 'batR'].indexOf(id), t = PCS[id]; return { x: S.batX, y: V.stageFB + S.bear + t.T / 2, z: S.batZ[j], yaw: 0 };
}
function offSlot(k, len) { const O = L3.OFFS; if (len < .2) return { x: O.scrapX, y: V.offF + O.bear + .011, z: O.z, yaw: 0 }; return { x: O.x, y: V.offF + O.bear + .019 + k * .038, z: O.z, yaw: 0 }; }
function* sawRow(S) {
  const row = S.row, g = W3.grp, SW = L3.SAW;
  /* the stock to the saw: the first cut of the strip is .7 from its left end; a board's is 1.8 */
  const first = row.ordered_crosscuts[0]; yield* takePiece(S, { x: S.root.position.x, y: S.root.position.y, z: S.root.position.z }, S.root.rotation.y, .5); S.cuts = 0;
  let e0z = SW.z - first.length; yield* layOnBed(S, e0z);
  for (let ci = 0; ci < row.ordered_crosscuts.length; ci++) {
    const cc = row.ordered_crosscuts[ci], last = ci === row.ordered_crosscuts.length - 1;
    if (ci > 0) { /* the strip's remainder is slid left to the saw: lifted, put down so its first .7 is left of the blade */
      yield* takePiece(S, { x: SW.x, y: V.bedTop + S.T / 2, z: S.root.position.z }, BEDYAW, .4); e0z = SW.z - cc.length; yield* layOnBed(S, e0z); }
    yield* handStow(); yield* sawPass(S);
    /* the cut: the piece and the rest are two things, a kerf apart */
    const kerf = cc.kerf, Ls = S.L, rem = Ls - cc.length - kerf, e0 = S.root.position.z - Ls / 2, P = PC[cc.piece];
    const o = mkTimber(cc.piece, cc.length, S.W, S.T, pieceKind(row), ci > 0, true); o.root.position.set(SW.x, V.bedTop + S.T / 2, e0 + cc.length / 2); o.root.rotation.y = BEDYAW; W3.grp.add(o.root); Object.assign(P, { root: o.root, mesh: o.mesh, state: 'bed', o });
    setLen(S, rem, true, S.fr); S.root.position.z = e0 + cc.length + kerf + rem / 2;   /* the rest is shorter: its middle moves, its far end does not; the jump check is told so */ { const q = prevPos.get(S.root); if (q) { q.x = S.root.position.x; q.y = S.root.position.y; q.z = S.root.position.z; } }
    yield* sawBack();
    /* the piece goes to its place */
    const sl = stageSlot(cc.piece); yield* takePiece(P, { x: SW.x, y: V.bedTop + P.T / 2, z: e0 + cc.length / 2 }, BEDYAW, .5); yield* carryTo(P, sl, sl.yaw, 1.3); yield* wait(.2); yield* letGo(P); P.state = 'staged'; P.root.position.set(sl.x, sl.y, sl.z); P.root.rotation.y = sl.yaw; yield* hand({ x: sl.x, y: sl.y + GRIP + .6, z: sl.z }, .9);
    if (last) { /* what is left is an offcut: it goes to the stack */
      const k = OFF.filter(q => q.L > .2).length, osl = offSlot(k, S.L), idx = OFF.length; yield* takePiece(S, { x: SW.x, y: V.bedTop + S.T / 2, z: S.root.position.z }, BEDYAW, .5); yield* carryTo(S, osl, osl.yaw, 1.3); yield* wait(.2); yield* letGo(S);
      S.state = 'offcut'; S.root.position.set(osl.x, osl.y, osl.z); S.root.rotation.y = osl.yaw; S.name = 'offcut ' + (idx + 1); OFF.push(S); yield* hand({ x: osl.x, y: osl.y + GRIP + .6, z: osl.z }, .9); } }
}
function* cutAll(commit) {
  V.warp = SAWK; yield* changeTool('grip'); aim('saw', true); yield* walk(L3.LC[0], L3.LC[1], PI); CRAB.stand = L3.LC;   /* the sawing is hurried: the hands and the saw run SAWK times as fast as they do elsewhere (still a hand's own speeds, in steps of 1/60 s), so the longest step is not longer than the others */
  for (const row of V.rows) yield* sawRow(STOCK[row.stock_id]);
  yield* handStow(); CRAB.stand = L3.W; yield* walk(L3.W[0], L3.W[1], PI); V.warp = 1;
}
/* ---- steps 3..12: a piece goes on, two screws go in ---- */
function* putOn(id, commit) {
  const P = PC[id], f = finalPose(id), sl = stageSlot(id), c = { x: f.x, y: f.y, z: f.z };
  yield* takePiece(P, { x: sl.x, y: sl.y, z: sl.z }, sl.yaw, .5); yield* carryTo(P, c, f.yaw, 1.6); yield* wait(.5); yield* letGo(P); placeFinal(P); commit();   /* the piece is down on its supports and the grip is open: the model is told in the same instant */
  yield* hand({ x: c.x, y: c.y + GRIP + .5, z: c.z }, .9);
}
function* driveScrews(host, commit) {
  yield* changeTool('driver'); const D = DM; { const hs = V.screwsOf[host].map(k => finalPose(k)); V.closeC = [hs.reduce((q, h) => q + h.x, 0) / hs.length, hs.reduce((q, h) => q + h.z, 0) / hs.length + .1]; aim('close', true); }
  for (const sid of V.screwsOf[host]) {
    const S = PC[sid], P = PCS[sid], f = finalPose(sid), h = V.holes[S.hole], top0 = V.blockTop + S.L - .014, e = .09;
    yield* hand({ x: h.x, y: top0 + .004 + Q_BASE + e + .3, z: h.z }); D.quillT = e; yield until(() => D.quill === e); yield* hand({ x: h.x, y: top0 + .004 + Q_BASE + e, z: h.z }, .4);   /* the socket slides over the head */
    S.state = 'driver'; D.screw = S; yield* wait(.3); yield* hand({ x: h.x, y: top0 + .004 + Q_BASE + e + .45, z: h.z }, .8);
    const surf = f.y + S.L / 2, wy = surf + S.L + .004 + Q_BASE + e;   /* its tip just touches the wood when the quill is at e; it goes down by its own length */
    yield* hand({ x: f.x, y: wy + .35, z: f.z }, 1.2); yield* hand({ x: f.x, y: wy, z: f.z }, .5); yield* wait(.25);
    D.spinV = 14; D.qv = S.L / 3.4; D.quillT = e + S.L; yield until(() => D.quill === D.quillT); yield* wait(.35); D.spinV = 0; D.qv = .3;
    D.screw = null; S.root.position.set(f.x, f.y, f.z); S.root.rotation.y = 0; S.state = 'fixed'; D.quillT = e; yield until(() => D.quill === e); yield* hand({ x: f.x, y: wy + .35, z: f.z }, .9);
  }
  for (const sid of V.screwsOf[host]) PC[sid].state = 'installed'; commit();
}
function* script() {
  const W = L3.W; CRAB.stand = W; yield* walk(W[0], W[1], PI);
  yield* doStep(1, probeHeads, 'probe');
  yield* doStep(2, cutAll, null);
  let n = 3; for (const id of V.timber) { const host = id; yield* doStep(n++, function* (commit) { yield* changeTool('grip'); yield* putOn(host, commit); }, 'bench'); yield* doStep(n++, function* (commit) { yield* driveScrews(host, commit); }, 'bench'); }
  V.say = 'The bench top is built.'; V.done = M.done(ST); aim('all', true); yield* changeTool(null); yield* handStow(); V.finished = true;
}

/* ---------------------------------------------------------------- stepping ---------------------------------------------------------------- */
function runScript(dt) {
  let guard = 0;
  while (Q.gen && guard++ < 60) {
    if (Q.wait) { if (!Q.wait.f(dt)) return; Q.wait = null; }
    let r; try { r = Q.gen.next(); } catch (e) { ERR('script', e); Q.gen = null; V.failed = 'the crab stopped: ' + (e && e.message); return; }
    if (r.done) { Q.gen = null; return; } Q.wait = r.value;
  }
}
const TRACK = () => { const out = [W3.grp && CRAB.grp ? ['crab', CRAB.grp] : null]; for (const k of TLS) out.push(['tool ' + k, TL[k].grp]); for (const id in PC) if (PC[id].root) out.push([id, PC[id].root]); for (const k in STOCK) out.push([k, STOCK[k].root]); return out.filter(Boolean); };
const prevPos = new Map();
function trackJumps() { for (const [n, o] of TRACK()) { const p = o.position, q = prevPos.get(o); if (q) { const d = hyp(p.x - q.x, p.y - q.y, p.z - q.z); if (d > V.jump) { V.jump = d; V.jumpWhat = n; } q.x = p.x; q.y = p.y; q.z = p.z; } else prevPos.set(o, { x: p.x, y: p.y, z: p.z }); } }
function tick1(dt, cdt) {   /* dt: the world's step (the hands, the crab, the saw); cdt: the clock's step (V.t, the page's own seconds); they differ only while the work is hurried (V.warp) */
  if (!V.settled && CRAB.ready) { stowPoint(DM.hand); DM.handT.copy(DM.hand); V.settled = true; }
  V.t += cdt; V.ticks++; if (V.started) { runScript(dt); crabStep(dt); } tickHand(dt); poseCrab(); poseBoom(); trackJumps();
  if (V.started && V.moveAt === null && (CRAB.walking || hyp(DM.hand.x - DM.handT.x, DM.hand.z - DM.handT.z) > 1e-3)) V.moveAt = performance.now();
}
/* a small step is at most 1/30 s of the world's time, and at most 1/60 s while the work is hurried, so no piece moves more than a hand's speed allows between two of them */
function tick(dt) { const K = V.warp || 1, cap = K > 1 ? 1 / 60 : 1 / 30, n = Math.max(1, Math.ceil(dt * K / cap - 1e-6)); for (let i = 0; i < n; i++) tick1(dt * K / n, dt / n); }

/* ---------------------------------------------------------------- the camera: the page's own, turned to the work with the game's focus (as the garden's Look button) ---------------------------------------------------------------- */
/* each view is a point of action A (it goes to the middle of the screen, a little above the centre, clear of the bottom card) and the points that must stay on the screen, all in the bench's frame (x right, y up from the base, z toward the viewer) */
const box = (x0, x1, y0, y1, z0, z1) => { const o = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) o.push([x, y, z]); return o; };
function viewSpec(view) {
  const W = L3.W, LC = L3.LC, S = L3.SAW, hx = V.heads.map(h => h.x), hz = V.heads.map(h => -h.y), hx0 = Math.min(...hx), hx1 = Math.max(...hx), hz0 = Math.min(...hz), hz1 = Math.max(...hz), crab = (c, r) => box(c[0] - r, c[0] + r, 0, 1.3, c[1] - r * .9, c[1] + r * .9);
  if (view === 'all') return { A: [-.95, .7, 1.4], pts: box(L3.SAW.post - .3, L3.RACK.x + .3, 0, 1.3, -.9, L3.OFFS.z + .4) };
  if (view === 'probe') return { A: [(hx0 + hx1) / 2, V.headZ, (hz0 + hz1) / 2], pts: box(hx0 - .15, hx1 + .15, 0, V.headZ + .7, hz0 - .15, hz1 + .15).concat(crab(W, .85), V.started && V.stepNo < 1 ? crab(L3.START, .6) : []) };
  if (view === 'saw') return { A: [S.x + .1, V.bedTop + .1, S.z - .2], pts: box(S.post - .3, L3.PILE.x + .6, 0, 1.55, L3.PILE.z - .3, L3.OFFS.z + .35).concat(crab(LC, .8)) };
  if (view === 'close') { const c = V.closeC || [1, 1]; return { A: [c[0], 1.0, c[1]], pts: box(Math.min(c[0], L3.BLOCK.x) - .3, Math.max(c[0], L3.BLOCK.x) + .3, .5, 1.45, Math.min(c[1], L3.BLOCK.z) - .3, W[1] + .1).concat(crab(W, .75)) }; }
  return { A: [(hx0 + hx1) / 2, V.headZ, (hz0 + hz1) / 2 + .1], pts: box(hx0 - .15, hx1 + .15, 0, V.headZ + .8, hz0 - .15, hz1 + .15).concat(box(L3.STAGE.bx - .3, L3.STAGE.bx + .3, .3, 1.3, L3.STAGE.bz[0] - .1, L3.STAGE.bz[0] + .1), crab(W, .85)) };   /* bench: a board is carried from the staging to the frame */
}
let CAMX = null;
/* the page's camera is (target on the ground, distance, theta, phi); find them so that A lands at the wanted pixel and every point lands inside the free part of the screen (the top cards, the left card, the bottom card, the Parts tab are left clear) */
function camFor(view) {
  const sp = viewSpec(view), c3 = V.cam3, fovD = (c3 && c3.fov) || 30, asp = (c3 && c3.aspect) || innerWidth / Math.max(1, innerHeight), th = V.yaw - .55, phi = .95, WW = innerWidth, HH = innerHeight;
  const cam = CAMX || (CAMX = new T.PerspectiveCamera(fovD, asp, .1, 800)); cam.fov = fovD; cam.aspect = asp; cam.updateProjectionMatrix();
  const wp = l => { const w = g2w(l[0], l[2]); return new T.Vector3(w.x, (V.base || 0) + l[1], w.z); }, A = wp(sp.A), pts = sp.pts.map(wp), P = [WW * .5, HH * .445];
  const x0 = WW * .04, x1 = WW * .96, y0 = Math.max(150, HH * .17), y1 = HH - 250, dmin = view === 'close' ? 9 : 9;   /* the page's own nearest is 9 */
  let tx = A.x, tz = A.z, dist = 14; const v = new T.Vector3(), ray = new T.Raycaster();
  const set = () => { const cp = Math.cos(phi), sn = Math.sin(phi); cam.position.set(tx + Math.sin(th) * cp * dist, sn * dist, tz + Math.cos(th) * cp * dist); cam.lookAt(tx, 0, tz); cam.updateMatrixWorld(true); };
  const px = p => { v.copy(p).project(cam); return [(v.x * .5 + .5) * WW, (-v.y * .5 + .5) * HH, v.z]; };
  const onPlane = (pix, y) => { ray.setFromCamera({ x: pix[0] / WW * 2 - 1, y: -(pix[1] / HH * 2 - 1) }, cam); const o = ray.ray.origin, d = ray.ray.direction, k = (y - o.y) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; };
  for (let it = 0; it < 28; it++) {
    set(); const a = px(A); let up = 0, dn = 0, lf = 0, rt = 0; for (const p of pts) { const q = px(p); up = Math.max(up, a[1] - q[1]); dn = Math.max(dn, q[1] - a[1]); lf = Math.max(lf, a[0] - q[0]); rt = Math.max(rt, q[0] - a[0]); }
    P[1] = clamp((y0 + up + y1 - dn) / 2, HH * .37, HH * .54); P[0] = clamp((x0 + lf + x1 - rt) / 2, WW * .4, WW * .6);   /* A floats inside the middle third, where the things round it fit best */
    const g0 = onPlane(a, A.y), g1 = onPlane(P, A.y); tx += g0.x - g1.x; tz += g0.z - g1.z; set();
    let s = 0; for (const p of pts) { const q = px(p), dx = q[0] - P[0], dy = q[1] - P[1], left = (q[1] > 500 ? 272 : x0), right = (q[1] < 195 ? 640 : x1);
      s = Math.max(s, dx < 0 ? -dx / (P[0] - left) : dx / (right - P[0]), dy < 0 ? -dy / (P[1] - y0) : dy / (y1 - P[1])); }
    dist = clamp(dist * clamp(s, .7, 1.4) ** .9, dmin, 60);
  }
  return { x: tx, z: tz, dist, theta: th, phi };
}
function aim(view, auto) {
  V.view = view; if (!V.ready) return false; const g = root.__gift; if (!g || !g.focus) return false;
  try { const f = camFor(view); if (g.own) g.own('bench look'); const c = V.camArg; if (c && 'theta' in c) { c.tx = f.x; c.tz = f.z; c.dist = f.dist; c.theta = f.theta; c.phi = f.phi; } else g.focus(f.x, f.z, f.dist, f.theta, f.phi);   /* the page's camera target is set at once (its own easing does the gliding: it works at any frame rate) */ if (!auto) { V.looks = (V.looks || 0) + 1; V.autoDone = true; } V.focusN = (V.focusN || 0) + 1; return true; } catch (e) { ERR('focus', e); return false; }
}


/* for the page test and the pictures: does any bench object stand on a camp object? Every part of the bench (in its own frame, level) against the old bench, the planned kit pieces, the shore work sites, the robots' lanes, the yard's rectangle, and everything else drawn in the scene (as circles). */
function clash() {
  const out = { n: 0, bad: [], minClear: 1e9, tops: null, distOld: null }; if (!V.ready || !SCENE || !V.sim || !W3.grp) return out;
  const sim = V.sim, pl = sim.pl, YP = sim.YP, g = W3.grp, keep = { p: g.position.clone(), r: g.rotation.y }, c = Math.cos(V.yaw), s = Math.sin(V.yaw);
  const toL = (x, z) => { const dx = x - V.ox, dz = z - V.oz; return [dx * c - dz * s, dx * s + dz * c]; };   /* world -> the bench's frame (g2w turned back) */
  g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true); const boxes = []; for (const ch of g.children) { if (ch === CRAB.grp) continue; const bb = new T.Box3().setFromObject(ch); if (!bb.isEmpty() && ch.visible !== false) boxes.push([ch.name || 'part', bb]); }
  { const cp = CRAB.grp ? new T.Box3().setFromObject(CRAB.grp) : null; if (cp && !cp.isEmpty()) boxes.push(['crab', cp]); }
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
    '#bench{display:none!important}' +   /* (the page's own graphics benchmark panel answers to the same word, &bench=1, when it runs the ultra tier: it is kept off this screen) */
    '#bn-panel{position:fixed;left:10px;right:10px;bottom:74px;z-index:12;margin:0 auto;max-width:600px;padding:10px 14px 12px;border-radius:14px;background:rgba(244,238,222,.96);color:#2b2620;font:700 17px/1.3 Georgia,serif;box-shadow:0 2px 10px rgba(0,0,0,.3);touch-action:manipulation}' +
    '#bn-say{min-height:22px}#bn-say.bad{color:#9a2d16}#bn-sub{font-weight:400;font-size:15px;margin-top:3px;color:#4a4238}#bn-count{font-weight:700;font-size:15px;margin-top:3px;color:#2b2620}' +
    '#bn-row{display:flex;gap:10px;margin-top:9px}#bn-row button{flex:1;min-height:50px;border-radius:25px;border:2px solid #2b2620;font:700 17px Georgia,serif;background:#f4eede;color:#2b2620;padding:0 12px;cursor:pointer;touch-action:manipulation}' +
    '#bn-row #bn-go{background:#2f7d3a;border-color:#1f5a28;color:#fff;flex:1.7}#bn-row button:active{transform:scale(.97)}';
  document.documentElement.appendChild(st);
  const p = document.createElement('div'); p.id = 'bn-panel'; p.innerHTML = '<div id="bn-say"></div><div id="bn-sub"></div><div id="bn-count"></div><div id="bn-row"><button id="bn-go" type="button">Build the bench top</button><button id="bn-look" type="button">Look at the bench</button></div>'; document.body.appendChild(p);
  Object.assign(UI, { p, say: p.querySelector('#bn-say'), sub: p.querySelector('#bn-sub'), count: p.querySelector('#bn-count'), go: p.querySelector('#bn-go'), look: p.querySelector('#bn-look'), ready: true });
  const stop = e => { e.stopPropagation(); }; for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click']) p.addEventListener(ev, stop);
  UI.go.addEventListener('click', () => tap()); UI.look.addEventListener('click', () => aim(V.view === 'all' && !V.started ? 'all' : V.view));
}
const countLine = () => ST ? 'Installed ' + M.installed(ST).length + ' of ' + BP.pieces.length + '. Offcuts ' + M.offcuts(ST).length + ' of ' + V.rows.length + '.' : '';
function tap() {
  V.taps++; if (!V.ready || V.started || !CRAB.ready || V.failed) return false; V.started = true; V.tapAt = performance.now(); Q.gen = script(); V.say = 'Step 1 of ' + V.nSteps + ': ' + STEPS[1]; aim('probe', true); return true;
}

/* ---------------------------------------------------------------- the page's frame ---------------------------------------------------------------- */
function init() { T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 }); DM.hand = new T.Vector3(); DM.handT = new T.Vector3(); }
function setup(sim, scene) {
  V.sim = sim; const s = chooseSite(sim, scene); if (!s) { V.failed = 'no open, level, dry ground beside the old bench'; return; }
  V.ox = s.ox; V.oz = s.oz; V.yaw = s.yaw; V.base = Math.max(s.fh, H(V.ox, V.oz)); V.site = s;
  const g = W3.grp = group('bench_world', null); g.position.set(V.ox, V.base, V.oz); g.rotation.y = V.yaw;
  buildFrame(g); buildRack(g); buildBlock(g); buildSaw(g); buildPile(g); buildStaging(g); buildScrews(g); buildTools(g); buildBoom(g);
  FIX.sawArm.rotation.y = PI / 2; CRAB.stand = L3.W; DM.hand.set(L3.START[0], 1.2, L3.START[1]); DM.handT.copy(DM.hand); loadCrab(); V.say = 'The robots suggest a bench top: three boards on this bare frame, beside the old bench. One crab will build it.';
  buildUi(); root.LI_BENCH.on = true; V.ready = true; V.t = 0;
}
function hideCrewCrab(rt, sim) { try { sim.robots.forEach((r, i) => { if (r.kind !== 'crab') return; const n = rt.node(i); if (n && n.visible) { n.visible = false; V.hid++; } }); } catch (e) { ERR('hide', e); } }
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.THREE) return; const rt = root.__li.campstart.rt(); if (!rt) return; const sim = rt.sim(); if (!sim) return;
    if (!T) init(); SCENE = scene || SCENE; V.cam3 = camera3 || V.cam3; V.camArg = cam || V.camArg; V.frames++;
    if (root.LI_DEVSTART) root.LI_DEVSTART.mendCrew(sim);
    if (!M) { loadModel(); if (!pollModel()) return; readBlueprint(); }
    if (!V.ready) { if (V.failed || !SCENE) return; try { setup(sim, SCENE); } catch (e) { V.failed = 'set-up: ' + (e && e.message); ERR('setup', e); } if (!V.ready) return; }
    if (W3.grp && SCENE) { let o = W3.grp; while (o.parent) o = o.parent; if (o !== SCENE) { SCENE.add(W3.grp); V.rebuilds++; } }
    hideCrewCrab(rt, sim);
    if (dt > 0) { const full = Math.min(.1, dt) * RATE; tick(full); } else tick(0);
    uiFrame(rt);
    if (!V.autoDone && !V.started && V.cam3 && V.frames > 20) { const now = performance.now(); V.lookT = V.lookT || now; if (now - V.lookT > 900) { V.lookT = now; if (aim('all', true)) { V.autoLook = (V.autoLook || 0) + 1; if (V.autoLook >= 5) V.autoDone = true; } } }
  } catch (e) { ERR('frame', e); }
}
function uiFrame() {
  if (!UI.ready) return; let card = false; try { card = !!(root.__gift && root.__gift.card && root.__gift.card()); } catch (e) { card = false; } UI.p.style.display = card ? 'none' : '';
  const say = V.failed ? 'No bench yet: ' + V.failed + '.' : V.say; if (say !== UI.text) { UI.text = say; UI.say.textContent = say; UI.say.className = V.failed || V.refusal ? 'bad' : ''; }
  const c = countLine(); if (c !== UI.countText) { UI.countText = c; UI.count.textContent = c; }
  UI.go.style.display = V.started || V.failed ? 'none' : ''; UI.go.disabled = !CRAB.ready;
}
window.addEventListener('pointerdown', e => { if (e.target && e.target.tagName === 'CANVAS') V.autoDone = true; }, true);
{ const prev = root.LI_ROAD && root.LI_ROAD.frame ? root.LI_ROAD : null; root.LI_ROAD = Object.assign({}, prev || { on: false }, { frame: (dt, scene, camera3, cam) => { if (prev) prev.frame(dt, scene, camera3, cam); frame(dt, scene, camera3, cam); }, benchShim: true }); }   /* driven through the page's existing LI_ROAD frame slot, as the jetty demo is */

/* ---------------------------------------------------------------- for the page test and the captures ---------------------------------------------------------------- */
const arr = v => [v.x, v.y, v.z];
function pieceReport(id) {
  const P = PC[id], out = { id, state: P.state, has: !!P.root, vis: false, inScene: false, centre: null, dims: null, pos: null };
  if (P.root) { let o = P.root; out.vis = true; out.inScene = false; for (let p = o; p; p = p.parent) { if (!p.visible) out.vis = false; if (p === SCENE) out.inScene = true; }
    W3.grp.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(P.root), c = bb.getCenter(new T.Vector3()), s = bb.getSize(new T.Vector3()); const l = W3.grp.worldToLocal(c.clone()), l0 = W3.grp.worldToLocal(bb.min.clone()), l1 = W3.grp.worldToLocal(bb.max.clone());
    out.centre = [l.x, -l.z, l.y]; out.dims = [Math.abs(l1.x - l0.x), Math.abs(l1.z - l0.z), Math.abs(l1.y - l0.y)]; out.pos = arr(P.root.position); }
  return out;
}
/* g-bench-3, for the page test: the arm as ONE chain, measured on the drawn meshes (every point in the bench's frame, metres). gaps: the mount's top to the shoulder's foot, the shoulder to the first link's
   start, the first link's end to the elbow, the elbow to the second link's start, its end to the wrist, the wrist to the head's ring. hold: the head's working tip (the grip's two jaw pads, the driver's
   socket) to the held thing's own box. body: how deep any point of a carried piece (a 5 x 3 x 3 grid over its box) is inside the crab's body boxes (chassis, shells, head, lamp, hopper, the mount). */
const BODY = ['chassis', 'shell_l', 'shell_r', 'head', 'lamp', 'lamp_dome', 'hopper', 'hopper_lid'];
function armInfo() {
  const o = { gaps: {}, maxGap: 0, hold: null, holdWhat: null, body: 0, bodyWhat: null }; if (!CRAB.grp || !BOOM.l1 || !BOOM.mount) return o;
  W3.grp.updateMatrixWorld(true); const G = W3.grp, Lp = (m, x, y, z) => G.worldToLocal(m.localToWorld(new T.Vector3(x, y, z))), u = BOOM, D = DM;
  const gap = (k, a, b) => { const d = a.distanceTo(b); o.gaps[k] = d; o.maxGap = Math.max(o.maxGap, d); };
  gap('mount', Lp(u.mount, u.mount.userData.x, u.mount.userData.top, u.mount.userData.z), Lp(u.base, 0, -.11, 0)); gap('shoulder', Lp(u.base, 0, 0, 0), Lp(u.l1, 0, 0, 0)); gap('l1_elbow', Lp(u.l1, 0, 0, 1), Lp(u.el, 0, 0, 0));
  gap('elbow_l2', Lp(u.el, 0, 0, 0), Lp(u.l2, 0, 0, 0)); gap('l2_wrist', Lp(u.l2, 0, 0, 1), Lp(u.wr, 0, 0, 0)); if (D.tool) gap('wrist_head', Lp(u.wr, 0, 0, 0), Lp(TL[D.tool].grp, 0, 0, 0));
  const boxOf = r => { const bb = new T.Box3(), inv = new T.Matrix4(); r.updateMatrixWorld(true); inv.copy(r.matrixWorld).invert(); r.traverse(m => { if (!m.isMesh) return; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); bb.union(b); }); return bb; };
  const distTo = (r, pw) => { const bb = boxOf(r), q = r.worldToLocal(pw.clone()); return bb.distanceToPoint(q); };
  const held = D.held && D.held.root ? D.held : null;
  if (held && D.tool === 'grip' && D.jaw <= .01) {   /* only while the jaws are shut on it: in letGo the jaws open BEFORE the piece is let go, so an open jaw is a release, not a hold */ const pts = TL.grip.grp.userData.jaws.map(j => j.localToWorld(new T.Vector3(0, -.155, -j.userData.sz * JAW_T / 2))); o.hold = Math.max(...pts.map(p => distTo(held.root, p))); o.holdWhat = held.id || held.sid || held.name; }
  if (D.screw && D.tool === 'driver') { const pw = TL.driver.grp.userData.sock.localToWorld(new T.Vector3(0, -.024, 0)); o.hold = distTo(D.screw.root, pw); o.holdWhat = D.screw.id; }
  if (held) { const hb = boxOf(held.root), cb = []; CRAB.model.traverse(n => { if (BODY.includes(n.name) && n.isMesh) cb.push([n.name, n]); }); cb.push(['mount', u.mount]);
    const boxes = cb.map(([nm, n]) => [nm, n, boxOf(n)]);
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) for (let k = 0; k <= 2; k++) { const pl = new T.Vector3(hb.min.x + (hb.max.x - hb.min.x) * i / 4, hb.min.y + (hb.max.y - hb.min.y) * j / 2, hb.min.z + (hb.max.z - hb.min.z) * k / 2), pw = held.root.localToWorld(pl);
      for (const [nm, n, bb] of boxes) { const q = n.worldToLocal(pw.clone()); if (bb.containsPoint(q)) { const dep = Math.min(q.x - bb.min.x, bb.max.x - q.x, q.y - bb.min.y, bb.max.y - q.y, q.z - bb.min.z, bb.max.z - q.z) * n.getWorldScale(new T.Vector3()).x; if (dep > o.body) { o.body = dep; o.bodyWhat = nm; } } } } }
  return o;
}
/* every bench object of a piece in the scene: an installed piece must be drawn exactly once */
function drawnCount() { const n = {}; if (!SCENE) return n; SCENE.traverse(o => { if (!o.visible) return; const m = /^bench_(.+)$/.exec(o.name || ''); if (m && PC[m[1]]) { let v = true; for (let p = o; p; p = p.parent) if (!p.visible) v = false; if (v) n[m[1]] = (n[m[1]] || 0) + 1; } }); return n; }

const WHERE = P => ({ stock: 'stock pile', pile: 'stock pile', block: 'screw block', bed: 'saw', grip: 'grip', staged: 'staged', installed: 'installed', driver: 'driver', fixed: 'installed (screw in the wood, step not finished)', offcut: 'offcut stack' }[P.state] || P.state);
root.__bench = { clash, armInfo, drawnCount,
  ready: () => V.ready, failed: () => V.failed, errs: () => V.errs.slice(), say: () => V.say, countLine, uiText: () => ({ say: UI.text, count: UI.countText }), stepNo: () => V.stepNo, done: () => V.done, finished: () => !!V.finished, started: () => V.started, tap, aim, view: () => V.view,
  M: () => M, bp: () => BP, state: () => JSON.parse(JSON.stringify(ST)), installed: () => M.installed(ST), offcuts: () => M.offcuts(ST), audit: () => M.audit(ST), modelDone: () => M.done(ST), next: () => ST.next, log: () => V.log.slice(), refusal: () => V.refusal,
  drawn: () => { const o = {}; for (const id of Object.keys(PC)) o[id] = pieceReport(id); return o; },
  where: () => { const o = {}; for (const id of Object.keys(PC)) o[id] = WHERE(PC[id]); return o; },
  drawnInstalled: () => Object.keys(PC).filter(id => PC[id].state === 'installed'), drawnPending: () => Object.keys(PC).filter(id => PC[id].state === 'fixed'),
  offcutsDrawn: () => OFF.map(o => ({ name: o.name, L: o.L, W: o.W, T: o.T, state: o.state, inScene: (() => { for (let p = o.root; p; p = p.parent) if (p === SCENE) return true; return false; })(), pos: arr(o.root.position), bbox: (() => { const bb = new T.Box3().setFromObject(o.root), s = bb.getSize(new T.Vector3()); return [s.x, s.y, s.z]; })() })),
  stock: () => Object.keys(STOCK).map(k => ({ id: k, state: STOCK[k].state, L: STOCK[k].L })),
  site: () => ({ ox: V.ox, oz: V.oz, yaw: V.yaw, base: V.base, info: V.findInfo, site: V.site, heads: V.heads, headZ: V.headZ, topZ: V.topZ }), world: () => W3.grp,
  crab: () => ({ x: CRAB.x, z: CRAB.z, yaw: CRAB.yaw, walking: CRAB.walking, ready: CRAB.ready, inScene: (() => { for (let p = CRAB.grp; p; p = p.parent) if (p === SCENE) return true; return false; })(), crewCrabHidden: V.hid, mixer: !!CRAB.mixer }),
  hand: () => arr(DM.hand), tool: () => DM.tool, tools: () => TLS.map(k => ({ kind: k, at: TL[k].at, pos: arr(TL[k].grp.position) })), held: () => DM.held ? DM.held.id || DM.held.name : null, reachErr: () => V.reachErr, jump: () => ({ max: V.jump, what: V.jumpWhat }), resetJump: () => { V.jump = 0; V.jumpWhat = ''; },
  tapInfo: () => ({ taps: V.taps, tapAt: V.tapAt, moveAt: V.moveAt, firstMoveMs: V.tapAt && V.moveAt ? V.moveAt - V.tapAt : null }), rebuilds: () => V.rebuilds, simT: () => V.t, rate: RATE, hidden: () => V.hid, blueprintText: () => root.LI_BENCH_BP_TEXT,
  look: () => aim(V.view), lookInfo: () => ({ looks: V.looks || 0, focusN: V.focusN || 0, auto: V.autoLook || 0, autoDone: !!V.autoDone }),
  project: (x, z, y) => { const c = V.cam3; if (!c) return null; const w = W3.grp.localToWorld(new T.Vector3(x, y || 0, z)), v = w.project(c); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, front: v.z < 1 }; },
  panel: () => { const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, show: getComputedStyle(e).display !== 'none' && b.width > 0, fs: parseFloat(getComputedStyle(e).fontSize), text: e.textContent }; }; return { panel: r('bn-panel'), go: r('bn-go'), look: r('bn-look'), say: r('bn-say'), count: r('bn-count'), W: innerWidth, H: innerHeight }; },
  /* run the build on by n steps of dt with no drawing between (the same small steps a frame is cut into) */
  step: (dt, n) => { for (let i = 0; i < n; i++) tick(dt); return V.stepNo; },
  runTo: (f, max) => { let t = 0; for (; t < (max || 600) && !f(); t += 1 / 30) tick(1 / 30); return t; },
  report: () => { const out = { added: 0, tris: 0 }; if (!SCENE) return out; SCENE.traverse(o => { if (/^bench_/.test(o.name)) { out.added++; if (o.isMesh) { const g = o.geometry; out.tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } } }); return out; }
};
root.LI_BENCH.frame = frame;
})(typeof window !== 'undefined' ? window : globalThis);
