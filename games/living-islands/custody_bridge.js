/* THE GIFT, ONE PLANK WITH AN IDENTITY (gate G1). Loaded only when the page URL has &custody=1 (islands_look.html); with no flag this file is never fetched and nothing in the game changes. See CUSTODY_WIRING.md.
   PART A (pure, no THREE, no DOM, no Math.random, no wall clock): turns MEASURED numbers into the witness objects the custody ledger (custody/custody.js) demands, keeps the one-plank shadow ledger beside the game's
     stock counts, checks that the two agree (nothing double counted, nothing lost), packs and unpacks the save, and holds the cistern's own water ledger (millilitres, a separate ledger from material stock).
     tests/custody-bridge-test.js runs it in plain node.
   PART B (THREE + DOM, added by phase): the plank mesh, the hooks from physical.js, boat_drive.js and camp_start.js, the measured grip, the developer overlay.
   Rules kept here: a witness is true only when its measurement is a real number inside its tolerance (a missing or unknown measurement is false); a timer or an animation clip never makes a witness true; a failed step changes nothing. */
(function (root) {
'use strict';
const LED = (root.LivingIslands && root.LivingIslands.custody) || (typeof require !== 'undefined' ? require('./custody/custody.js') : null);   /* the browser loads custody/custody.js first; a node test hands it over on globalThis.LivingIslands */
const num = v => typeof v === 'number' && isFinite(v);
const ok = (c) => c === true;
const ID = 'plank-001', BUILD = 'cistern', SOCKET = 'lining1', SOCK_PLACE = 'site:' + BUILD + ':' + SOCKET, ROBOT_TOOL = 'jaw', ROBOT_CAP = 5, PLANK_MASS = 2;
/* tolerances (TUNING, calibrated on the software-GL page; the ledger's own anchor tolerance is 0.05 m and is not loosened here) */
const TOL = { reach: 2.9, stableU: 2.5, dockSpeed: 3, dry: .05, bayFree: 1.2, support: .02, slope: .3, tilt: .35, tabDeg: 12, yaw: .12, gripGap: .0015, drift: .001, jump: .001, pose: .03, fold: .2, settle: .0006 };
const WATER = { CAP_ML: 12000 * 1000, RATE_LPS: { showers: .8, rain: 1.6, storm: 3 } };   /* a 2.6 m ring 2.2 m high holds about 11.7 cubic metres, the card says 12,000 litres; the rate in rain matches the barrel's 1.6 L/s */
const dist3 = (a, b) => (a && b && num(a.x) && num(a.y) && num(a.z) && num(b.x) && num(b.y) && num(b.z)) ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : NaN;

/* ---------------- witnesses from measurements: every value must be a real finite number inside its tolerance, or the witness is false ---------------- */
const W = {
  load: m => ({ itemSupportedOnDeck: num(m.dist) && m.dist <= TOL.reach && num(m.room) && m.room >= 1, tenderStable: num(m.speed) && Math.abs(m.speed) <= TOL.stableU }),
  dock: m => ({ tenderAtDock: num(m.berthDist) && num(m.landR) && m.berthDist <= m.landR && num(m.speed) && Math.abs(m.speed) < TOL.dockSpeed, itemSupportedOnDock: num(m.supportY) && num(m.tide) && m.supportY - m.tide >= TOL.dry }),
  bay: m => ({ bayClear: num(m.clearance) && m.clearance >= TOL.bayFree && m.roomUnits === true, itemSupportedInBay: num(m.supportErr) && Math.abs(m.supportErr) <= TOL.support }),
  approach: m => ({ routeClear: num(m.blocked) && m.blocked === 0, groundOk: num(m.slope) && m.slope <= TOL.slope, battery: num(m.charge) ? m.charge : undefined }),
  align: m => ({ anchorDistance: num(m.anchorDistance) ? m.anchorDistance : undefined, orientationOk: num(m.tabDeg) && m.tabDeg <= TOL.tabDeg, jointLimitsOk: ok(m.settled) && num(m.reach) && m.reach >= .6, collisionFree: num(m.clearance) && m.clearance > 0 }),
  engage: m => ({ gripContact: num(m.gap) && num(m.tabT) && Math.abs(m.gap - m.tabT) <= TOL.gripGap && num(m.anchorDistance) && m.anchorDistance <= .05, toolLocked: ok(m.closeSettled) && num(m.grip) && m.grip > .01, supportedLoadInPlace: num(m.drift) && m.drift <= TOL.drift }),
  transfer: m => ({ poseContinuous: num(m.jump) && m.jump <= TOL.jump, capacityOk: num(m.mass) && num(m.capacity) && m.mass <= m.capacity, stable: num(m.tilt) && m.tilt <= TOL.tilt, battery: num(m.charge) ? m.charge : undefined }),
  travel: m => ({ cargoAttached: ok(m.attached), sweptClear: num(m.blocked) && m.blocked === 0, terrainOk: num(m.slope) && m.slope <= TOL.slope, battery: num(m.charge) ? m.charge : undefined }),
  align_dest: m => ({ destinationClear: ok(m.socketFree) && num(m.clearance) && m.clearance > 0, orientationOk: num(m.yawErr) && Math.abs(m.yawErr) <= TOL.yaw, collisionFree: num(m.minClear) && m.minClear > .005, validSupport: num(m.supportErr) && Math.abs(m.supportErr) <= TOL.support }),
  lower: m => ({ destSupport: num(m.bottomErr) && Math.abs(m.bottomErr) <= .01, stableTarget: num(m.tilt) && m.tilt <= TOL.tilt }),
  release: m => ({ destSupport: num(m.bottomErr) && Math.abs(m.bottomErr) <= .01, stableTarget: num(m.tilt) && m.tilt <= TOL.tilt, jawsOpen: num(m.gap) && num(m.tabT) && m.gap >= m.tabT + .004 }),
  ret: m => ({ armFolded: num(m.fold) && m.fold <= TOL.fold, noCargo: num(m.cargo) && m.cargo === 0 }),
  install: m => ({ fastened: ok(m.holdDone), poseOk: num(m.poseErr) && m.poseErr <= TOL.pose, orientationOk: num(m.yawErr) && Math.abs(m.yawErr) <= TOL.yaw, supported: num(m.bottomErr) && Math.abs(m.bottomErr) <= .015 })
};

/* ---------------- the shadow: one plank in the custody ledger, the rest of the stock stays a count ---------------- */
function newShadow() { return { ledger: LED.createLedger(), pose: null, note: [], water: waterNew() }; }
/* where the game's own counters must agree with the ledger. g = { stock:{planks}, boatLoad:{planks}, hand:[kinds], placed: n units placed in the plank's stage } */
function auditCounts(sh, g) {
  const out = [], it = sh.ledger.item(ID); try { LED.audit(sh.ledger); } catch (e) { out.push('ledger: ' + e.message); }
  if (!it) return out; const pl = it.place, stock = (g.stock && g.stock.planks) || 0, boat = (g.boatLoad && g.boatLoad.planks) || 0, hand = (g.hand || []).filter(k => k === 'planks').length;
  if (pl === 'tender' && boat < 1) out.push('plank-001 is on the tender but the boat load holds no plank');
  if (pl === 'yard_bay' && stock < 1) out.push('plank-001 is in the yard bay but the stock holds no plank');
  if (pl.indexOf('gripper:') === 0 && hand < 1) out.push('plank-001 is in a gripper but the build hand holds no plank');
  if ((pl.indexOf('site:') === 0 || pl.indexOf('installed:') === 0) && !(g.placed >= 1)) out.push('plank-001 is at the site but no unit is counted as placed');
  if (pl !== 'yard_bay' && LED.stockCounts(sh.ledger).planks !== 0) out.push('the derived stock counts a plank that is not in the yard bay');
  return out;
}
/* the plank is one of the stock units, so the game stock may hold MORE planks than the ledger, never fewer: the units the ledger holds back from everyone else */
const reservedUnits = (sh, kind) => (kind === 'planks' && sh.ledger.where(ID) === 'yard_bay') ? 1 : 0;

/* ---------------- save and restore ---------------- */
function pack(sh) { return { v: 1, ledger: sh.ledger.snapshot(), pose: sh.pose ? JSON.parse(JSON.stringify(sh.pose)) : null, water: Object.assign({}, sh.water) }; }
/* restore: the ledger is rebuilt and audited; a plank that was in a gripper goes back to the yard bay (the robot errand is not saved, the unit in a hand goes back on the heap, see restoreStock) with a witnessed stable support, same one plank. */
function unpack(p) {
  if (!p || typeof p !== 'object' || p.v !== 1) throw new Error('bad custody save');
  const sh = { ledger: LED.restoreLedger(p.ledger), pose: p.pose && typeof p.pose === 'object' ? p.pose : null, note: [], water: waterCheck(p.water) };
  for (const j of sh.ledger.jobs()) {
    if (j.status !== 'active') continue; const it = sh.ledger.item(j.itemId);
    if (it.place === 'gripper:' + j.robotId) { sh.ledger.abortJob({ jobId: j.id, witness: { stableSupport: true, place: 'yard_bay' }, cause: 'save loaded mid-carry: the unit goes back on the yard heap, the same one plank' }); sh.note.push('rolled back from the gripper to the yard bay'); if (sh.pose) sh.pose.rolledBack = true; }
    else if (sh.ledger.reservations().some(r => r.id === j.id)) { sh.ledger.abortJob({ jobId: j.id, cause: 'save loaded before the grip: the reservation is cancelled, nothing moved' }); sh.note.push('reservation cancelled'); }
  }
  return sh;
}

/* ---------------- the cistern's water: millilitres, whole numbers, so nothing can leak by rounding. rained = stored + overflow + drawn, always. ---------------- */
function waterNew() { return { ml: 0, capMl: WATER.CAP_ML, rainedMl: 0, overflowMl: 0, drawnMl: 0, catching: false }; }
function waterCheck(w) {
  if (w === undefined || w === null) return waterNew();
  if (typeof w !== 'object') throw new Error('bad water save');
  for (const k of ['ml', 'capMl', 'rainedMl', 'overflowMl', 'drawnMl']) if (!Number.isInteger(w[k]) || w[k] < 0) throw new Error('bad water save: ' + k);
  if (w.capMl !== WATER.CAP_ML || w.ml > w.capMl || w.rainedMl !== w.ml + w.overflowMl + w.drawnMl || typeof w.catching !== 'boolean') throw new Error('bad water save: the litres do not add up');
  return { ml: w.ml, capMl: w.capMl, rainedMl: w.rainedMl, overflowMl: w.overflowMl, drawnMl: w.drawnMl, catching: w.catching };
}
/* rain falls on the roof and gutter only; with no gutter (the cistern not finished) nothing is caught and nothing is counted. dt in seconds of game time, weather = the game's own weather word. */
function waterRain(w, weather, dt) {
  const rate = WATER.RATE_LPS[weather] || 0; if (!w.catching || !(dt > 0) || !rate) return w;
  const inflow = Math.round(rate * 1000 * dt), take = Math.min(inflow, w.capMl - w.ml);
  return { ml: w.ml + take, capMl: w.capMl, rainedMl: w.rainedMl + inflow, overflowMl: w.overflowMl + (inflow - take), drawnMl: w.drawnMl, catching: true };
}
/* nothing is drawn by magic: a named use and a real volume, or the call changes nothing */
function waterDraw(w, use, litres) {
  if (typeof use !== 'string' || !use.trim()) throw new Error('water draw: a named use is required');
  const ml = Math.round(litres * 1000); if (!(ml > 0)) throw new Error('water draw: a positive volume is required'); if (ml > w.ml) throw new Error('water draw: the cistern holds only ' + (w.ml / 1000) + ' litres');
  return { ml: w.ml - ml, capMl: w.capMl, rainedMl: w.rainedMl, overflowMl: w.overflowMl, drawnMl: w.drawnMl + ml, catching: w.catching };
}
const waterLitres = w => w.ml / 1000, waterFill = w => w.ml / w.capMl;

const CORE = { ID, BUILD, SOCKET, SOCK_PLACE, ROBOT_TOOL, ROBOT_CAP, PLANK_MASS, TOL, WATER, W, dist3, newShadow, auditCounts, reservedUnits, pack, unpack, waterNew, waterCheck, waterRain, waterDraw, waterLitres, waterFill, LED };
if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
root.LI_CUSTODY = root.LI_CUSTODY || {}; root.LI_CUSTODY.core = CORE;
if (typeof window === 'undefined' || typeof document === 'undefined') return;
/* ====================================================================== PART B: the page layer ====================================================================== */
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('custody') !== '1' || Q0.get('physical') === '0') { root.LI_CUSTODY.page = null; return; }
const DEVMODE = Q0.get('dev') === '1';
const hypot = Math.hypot, clampN = (v, a, b) => v < a ? a : v > b ? b : v;
let X = null, A = null, T = null;
const S = { sh: null, mesh: null, rack: null, rackMesh: null, carry: null, glide: null, errs: [], probs: [], refusal: '', ready: false, t: 0, lastAudit: 0, dev: null, devT: 0, restored: false, ph2: null };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (S.errs.length < 30) S.errs.push(tag + ' ' + e.message); return undefined; } };
const STOCK_CAP = () => { try { return (root.LI_GIFT.core.STOCK_CAP) || 60; } catch (e) { return 60; } };
const where = () => S.sh && S.sh.ledger.where(ID);
const bdPage = () => { try { return root.LI_BOAT_DRIVE.page; } catch (e) { return null; } };
const gy = (x, z) => X.gy(x, z);
const PLANK = { len: 1.2, th: .08, wid: .18, tab: { len: .12, hgt: .16, th: .016 } };

/* ---- the one plank: a real mesh, the marked plank with a pale painted end and an iron grip strap on the other end ---- */
function buildPlank() {
  const g = new T.Group(); g.name = 'plank-001'; g.userData.custodyId = ID; g.rotation.order = 'YXZ';
  const mat = c => new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .85, metalness: .02, flatShading: true });
  const body = new T.Mesh(new T.BoxGeometry(PLANK.len, PLANK.th, PLANK.wid), mat(0xa88a5c)); body.name = 'plank_body'; body.castShadow = true;
  const pale = new T.Mesh(new T.BoxGeometry(.22, PLANK.th + .004, PLANK.wid + .004), mat(0xf0ead8)); pale.position.x = PLANK.len / 2 - .11; pale.name = 'pale_end';
  const tab = new T.Mesh(new T.BoxGeometry(PLANK.tab.len, PLANK.tab.hgt, PLANK.tab.th), mat(0x4a4a44)); tab.position.set(-PLANK.len / 2 - PLANK.tab.len / 2, 0, 0); tab.name = 'grip_tab';   /* the one added component: an iron strap on the tail end, thin enough for the collector's fingers (their gap is about 2.4 cm) */
  g.add(body, pale, tab); g.visible = false; return g;
}
function buildRack() {   /* a low bench of two sleepers: the plank lies on it at the height the arm reaches (phase 2 sets the height from the measurement) */
  const g = new T.Group(); g.name = 'plank_rack'; const m = new T.MeshStandardMaterial({ color: new T.Color(0x6b5a44).convertSRGBToLinear(), roughness: .9, flatShading: true });
  const a = new T.Mesh(new T.BoxGeometry(.16, 1, .3), m), b = new T.Mesh(new T.BoxGeometry(.16, 1, .3), m); a.name = b.name = 'sleeper'; g.add(a, b); g.visible = false; return g;
}
const setWorld = (x, y, z, yaw, rx, rz) => { const V = X.V(); if (S.mesh.parent !== V.group) V.group.attach(S.mesh); S.mesh.position.set(x, y, z); S.mesh.rotation.set(rx || 0, yaw || 0, rz || 0, 'YXZ'); S.mesh.visible = true; };

/* ---- where the rack stands: found once near the plank heap, on free ground, then fixed (the same every load) ---- */
function rackSpot() {
  if (S.rack) return S.rack; const L = X.layout(), st = L.stores[0], others = L.stores.slice(1); let best = null, bs = 1e9;
  for (let r = 2.2; r <= 3.4 && !best; r += .4) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r, h = X.A().H(x, z);
    if (h > 1.1 && h < 4.5 && X.A().slope(x, z) < .3 && X.A().free(x, z, 1.6) && others.every(o => hypot(o.x - x, o.z - z) > 2.6) && hypot(x - L.pad.x, z - L.pad.z) > 3) { const sc = r + Math.abs(Math.sin(a - Math.atan2(L.tan[1], L.tan[0]))) * .3; if (sc < bs) { bs = sc; best = { x, z }; } } }
  if (!best) best = { x: st.x + 2.4 * L.tan[0], z: st.z + 2.4 * L.tan[1] };
  S.rack = { x: best.x, z: best.z, yaw: Math.atan2(L.tan[0], L.tan[1]) + Math.PI / 2 }; return S.rack;
}
const RACK_H = .31;   /* the plank's underside, above the ground: set from the arm's measured pad height in phase 2 (TUNING) */
function layRack() {
  const r = rackSpot(), g = S.rackMesh; if (!g) return; g.position.set(r.x, gy(r.x, r.z), r.z); g.rotation.y = r.yaw; g.visible = true;
  g.children.forEach((c, i) => { c.scale.y = RACK_H; c.position.set((i ? .32 : -.32), RACK_H / 2, 0); });
}
const plankRestY = () => gy(rackSpot().x, rackSpot().z) + RACK_H + PLANK.th / 2;

/* ---- what the ledger says, drawn: every frame the one mesh is put where the ledger says the plank is ---- */
function dockSpot(Lnd) {
  const bd = bdPage(), l = bd && bd.landings().find(q => q.id === (Lnd && Lnd.id)); if (!l || !l.berth) return null;
  let dx = l.x - l.berth.x, dz = l.z - l.berth.z; const d = hypot(dx, dz) || 1; dx /= d; dz /= d;
  let t = 1.5; const tide = X.C().tide(); while (t < 9 && X.A().H(l.x + dx * t, l.z + dz * t) - tide < .35) t += .5;   /* up the beach from the landing to the first dry ground */
  return { x: l.x + dx * t, z: l.z + dz * t, yaw: Math.atan2(dx, dz) + Math.PI / 2, berth: l.berth, land: l };
}
function drawPlank() {
  if (!S.sh || !S.mesh) return; const pl = where(); if (!pl) { S.mesh.visible = false; return; }
  if (S.glide) return;   /* the glide moves it */
  if (pl === 'water') return;   /* floatPose (called from the float loop) puts it on the water */
  if (pl === 'tender') {
    const bd = bdPage(), md = bd && bd.mounted && bd.mounted(); if (!md) { S.mesh.visible = false; return; }
    if (S.mesh.parent !== md) md.add(S.mesh); S.mesh.visible = md.visible !== false; S.mesh.position.set(0, .29, 0); S.mesh.rotation.set(0, 0, 0, 'YXZ'); return;
  }
  if (pl === 'dock') { const d = S.sh.pose && S.sh.pose.dock; if (d && !S.carry) setWorld(d.x, gy(d.x, d.z) + PLANK.th / 2 + .02, d.z, d.yaw); return; }
  if (pl === 'yard_bay') { if (S.carry) return; const r = rackSpot(); setWorld(r.x, plankRestY(), r.z, r.yaw); return; }
  if (S.ph2 && S.ph2.draw) S.ph2.draw(pl);
}

/* ---- the float: the loop in physical.js calls this for the marked plank instead of drawing an instance ---- */
const owns = f => !!(S.sh && S.sh.pose && S.sh.pose.floatId === f.id && where() === 'water');
function floatPose(f, y, yaw, rx, rz) { setWorld(f.x, y, f.z, yaw, rx, rz); }
function tryLoad(f, bs, used, cap) {
  const sh = S.sh, m = { dist: hypot(bs.b.x - f.x, bs.b.z - f.z), room: cap - used, speed: bs.u };
  try { sh.ledger.transfer({ id: ID, to: 'tender', witness: W.load(m), cause: 'rowed within ' + m.dist.toFixed(1) + ' m of it and hauled it aboard the tender' }); S.refusal = ''; return true; }
  catch (e) { S.refusal = 'not loaded: ' + e.message; return false; }
}

/* ---- the unload: the tender at a landing, the plank is lifted onto the dock, not into the stock ---- */
function onUnload(r, Lnd, stockBefore) {
  if (!S.sh || where() !== 'tender' || !(r.stock.planks > (stockBefore.planks || 0))) return r;
  const keep = () => { const st = Object.assign({}, r.stock); st.planks -= 1; const ld = Object.assign({}, r.boat.load, { planks: (r.boat.load.planks || 0) + 1 }); return Object.assign({}, r, { stock: st, boat: Object.assign({}, r.boat, { load: ld }), moved: r.moved - 1 }); };
  const ds = dockSpot(Lnd), bs = bdPage().state(); if (!ds) { S.refusal = 'no landing under the boat'; return keep(); }
  const m = { berthDist: hypot(bs.b.x - ds.berth.x, bs.b.z - ds.berth.z), landR: ds.land.r, speed: bs.u, supportY: X.A().H(ds.x, ds.z), tide: X.C().tide() };
  try { S.sh.ledger.transfer({ id: ID, to: 'dock', witness: W.dock(m), cause: 'the tender is at the ' + Lnd.id + ' landing; the plank is lifted onto the dock' }); }
  catch (e) { S.refusal = 'not unloaded: ' + e.message; return keep(); }
  S.refusal = ''; const w = new T.Vector3(); S.mesh.getWorldPosition(w); const q = new T.Quaternion(); S.mesh.getWorldQuaternion(q); const e = new T.Euler().setFromQuaternion(q, 'YXZ');
  S.sh.pose = Object.assign(S.sh.pose || {}, { dock: { x: ds.x, z: ds.z, yaw: ds.yaw } });
  X.V().group.attach(S.mesh); S.glide = { t: 0, dur: 1.1, from: { x: w.x, y: w.y, z: w.z, yaw: e.y }, to: { x: ds.x, y: gy(ds.x, ds.z) + PLANK.th / 2 + .02, z: ds.z, yaw: ds.yaw } };
  const st = Object.assign({}, r.stock); st.planks -= 1; return Object.assign({}, r, { stock: st, moved: r.moved - 1 });   /* the plank is on the dock, not in the stock: it is counted when it reaches the bay */
}
const aboardUnits = () => (S.sh && where() === 'tender') ? 1 : 0;
function glideTick(dt) {
  const g = S.glide; if (!g) return; g.t += dt; const k = clampN(g.t / g.dur, 0, 1), e = k * k * (3 - 2 * k);
  setWorld(g.from.x + (g.to.x - g.from.x) * e, g.from.y + (g.to.y - g.from.y) * e + Math.sin(k * Math.PI) * .5, g.from.z + (g.to.z - g.from.z) * e, g.from.yaw + (g.to.yaw - g.from.yaw) * e);
  if (k >= 1) S.glide = null;
}

/* ---- the carry up the beach: the existing carry code (a path walked by distance, only while a person holds or has pressed the button) ---- */
function startCarryUp(auto) {
  if (where() !== 'dock' || S.carry || S.glide) return false; const d = S.sh.pose.dock, r = rackSpot();
  S.carry = { auto: !!auto, c: X.carryNew('plank', [{ x: d.x, z: d.z }, { x: r.x, z: r.z }]) }; return true;
}
function carryTick(dt) {
  const c0 = S.carry; if (!c0) return; const hold = X.P.holdId === 'pplank001', c = X.carryStep(c0.c, { hold, auto: c0.auto }, dt); c0.c = c;
  const q = X.pathAt(c.path, c.d); setWorld(q.x, gy(q.x, q.z) + .6 + Math.sin(S.t * 8) * .04, q.z, q.yaw + Math.PI / 2);
  if (c.phase === 'placed') arriveBay();
}
function clearanceAt(x, z) { let r = 0; for (let k = .4; k <= 2.4; k += .2) { if (X.A().free(x, z, k)) r = k; else break; } return r; }
function arriveBay() {
  const r = rackSpot(); setWorld(r.x, plankRestY(), r.z, r.yaw); S.mesh.updateMatrixWorld(true); S.rackMesh.updateMatrixWorld(true);
  const bb = new T.Box3().setFromObject(S.rackMesh.children[0]), bot = new T.Box3().setFromObject(S.mesh.getObjectByName('plank_body'));
  const st = X.stockOf(), m = { clearance: clearanceAt(r.x, r.z), roomUnits: (st.planks || 0) < STOCK_CAP(), supportErr: bot.min.y - bb.max.y };
  try { S.sh.ledger.transfer({ id: ID, to: 'yard_bay', witness: W.bay(m), completionId: 'bay-in-' + (S.bayN = (S.bayN || 0) + 1), cause: 'carried up the beach and laid on the yard bench' }); }
  catch (e) { S.refusal = 'not laid in the bay: ' + e.message; S.bayN--; S.carry.c = Object.assign({}, S.carry.c, { phase: 'carry', d: Math.max(0, S.carry.c.total - .01) }); return; }
  S.refusal = ''; S.carry = null; const s2 = Object.assign({}, X.stockOf()); s2.planks = (s2.planks || 0) + 1; X.A().patch({ stock: s2 }); X.A().renderUi(); X.A().toast('The marked plank is on the yard bench.', 3600);
}

/* ---- the game's own counters, read for the audit ---- */
function counters() {
  const b = X.ph().b, bs = bdPage() && bdPage().state(), st = X.stockOf();
  let placed = 0; if (b && b.id === BUILD) { const a = X.planFor(b.id); for (let i = 0; i < 4; i++) if (a.kinds[i].indexOf('planks') >= 0) placed += b.placed[i]; } else if (X.A().S().build === BUILD) placed = 1;
  return { stock: { planks: st.planks || 0 }, boatLoad: { planks: bs && bs.ready ? ((bs.b.load || {}).planks || 0) : 0 }, hand: (b && b.hand) || [], placed };
}
function auditNow() { if (!S.sh) return []; const p = auditCounts(S.sh, counters()); S.probs = p; return p; }

/* ---- the plank is made once: the marked float of the opening ---- */
function ensureItem() {
  if (!S.sh || S.sh.ledger.item(ID) || (S.sh.pose && S.sh.pose.migrated)) return; const op = X.ph().op, s = X.A().S();
  if (op && op.on && !s.dockDone) { const f = op.floats.find(q => q.kind === 'planks' && !q.gone); if (!f) return;
    S.sh.ledger.addItem({ id: ID, kind: 'plank', mass: PLANK_MASS, place: 'water', cause: 'the marked plank floats near the dock at the opening (the first of the three floating planks)' }); S.sh.pose = Object.assign(S.sh.pose || {}, { floatId: f.id, migrated: true }); }
}

/* ---- the frame ---- */
function tick(dt) {
  if (!S.ready || !S.sh) return; S.t += dt; SOFT(layRack, 'rack'); SOFT(ensureItem, 'ensure'); SOFT(() => glideTick(dt), 'glide'); SOFT(() => carryTick(dt), 'carry');
  if (S.ph2 && S.ph2.tick) SOFT(() => S.ph2.tick(dt), 'ph2');
  SOFT(drawPlank, 'draw'); S.lastAudit += dt; if (S.lastAudit > .5) { S.lastAudit = 0; SOFT(auditNow, 'audit'); }
  if (DEVMODE) { S.devT += dt; if (S.devT > .25) { S.devT = 0; SOFT(devDraw, 'dev'); } }
}

/* ---- the player's side: tap or hold the plank on the dock ---- */
function targets() { if (!S.sh || where() !== 'dock' || S.glide || !S.mesh.visible) return []; const p = S.mesh.position; return [{ id: 'pplank001', p: { x: p.x, z: p.z }, up: .5, rad: 56, hold: true }]; }
function activate(id) {
  if (id !== 'pplank001') return false; const c = X.A().card('pplank', '<h2>The marked plank</h2><p>It lies on the dock where the tender left it, a pale painted end and an iron strap on the other. Hold it to carry it up the beach to the yard bench, or press the button.</p>'); c.appendChild(X.A().xbtn());
  c.appendChild(X.A().row(X.A().btn('Carry it up', () => { X.A().closeCard(); startCarryUp(true); }, 'pri'), X.A().btn('Close', X.A().closeCard))); return true;
}
function holdStart() { if (X.P.holdId === 'pplank001' && !S.carry) startCarryUp(false); }
function info(id) { return id === 'pplank001' ? { name: 'The marked plank (plank-001)', use: 'One plank with an id. It is the cistern\'s lining plank.', needs: 'Your hands, or a free robot', action: 'Hold it to carry it up' } : null; }
function marker() { if (S.sh && where() === 'dock' && !S.glide && !S.carry) { const d = S.sh.pose.dock; return { x: d.x, z: d.z, r: 1.6, tag: 'cplank' }; } return null; }
const reserved = k => S.sh ? reservedUnits(S.sh, k) : 0;
const heldInBay = k => S.sh && k === 'planks' && where() === 'yard_bay' ? 1 : 0;

/* ---- save and restore ---- */
function save() { return S.sh ? pack(S.sh) : null; }
function restore(cust) {
  S.carry = null; S.glide = null; S.refusal = '';
  if (cust) { try { S.sh = unpack(cust); S.restoreNote = S.sh.note.slice(); } catch (e) { S.errs.push('custody save refused: ' + e.message); S.sh = newShadow(); S.restoreNote = ['the custody save was refused, a fresh ledger started']; } }
  else S.sh = newShadow();
  S.restored = true; if (S.mesh) S.mesh.visible = false;
}

/* ---- the developer overlay (&custody=1&dev=1): the ledger state, the plank's place and the log ---- */
function devDraw() {
  if (!S.dev) { const d = document.createElement('div'); d.id = 'custody-dev'; d.style.cssText = 'position:fixed;left:8px;top:64px;z-index:40;width:330px;max-height:52vh;overflow:hidden;background:rgba(20,16,10,.78);color:#f1e7c8;font:11px/1.35 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre-wrap'; document.body.appendChild(d); S.dev = d; }
  const L = S.sh.ledger, it = L.item(ID), job = L.jobs()[0], c = counters(), lg = L.log().slice(-7);
  S.dev.textContent = ['CUSTODY (dev)  ' + (it ? ID + ' @ ' + it.place : 'no plank yet'), 'job: ' + (job ? job.id + ' ' + job.phase + ' ' + job.status : '-') + '   stage: ' + (L.builds()[0] ? L.builds()[0].stage : '-'),
    'stock planks ' + c.stock.planks + '  boat ' + c.boatLoad.planks + '  hand ' + c.hand.length + '  placed ' + c.placed + '  derived ' + LED.stockCounts(L).planks,
    'audit: ' + (S.probs.length ? S.probs.join('; ') : 'ok') + (S.refusal ? '\nrefused: ' + S.refusal : ''), 'water ' + waterLitres(S.sh.water).toFixed(1) + ' L, overflow ' + (S.sh.water.overflowMl / 1000).toFixed(1) + ' L' + (S.sh.water.catching ? '' : ' (no gutter yet)'), '-- log'].concat(lg.map(e => e.n + ' ' + e.type + ' ' + (e.from || '') + (e.to ? '>' + e.to : '') + (e.phase ? ' ' + e.phase : '') + ' | ' + e.cause.slice(0, 40))).join('\n');
}

function attach(x) {
  X = x; A = X.A(); T = X.T(); S.sh = S.sh || newShadow(); S.mesh = buildPlank(); S.rackMesh = buildRack(); const V = X.V(); V.group.add(S.mesh); V.group.add(S.rackMesh); S.ready = true; return true;
}
const page = { on: true, attach, tick, owns, floatPose, tryLoad, onUnload, aboardUnits, targets, activate, holdStart, info, marker, reserved, heldInBay, save, restore, takesOver: () => false, gate: () => true, devDraw };
root.LI_CUSTODY.page = page;
/* the testing handle: the page test and the pictures read the ledger with it (read only) */
root.__custody = { ledger: () => S.sh && S.sh.ledger, state: () => S.sh && { place: where(), pose: S.sh.pose, probs: S.probs.slice(), refusal: S.refusal, errs: S.errs.slice(), carry: !!S.carry, glide: !!S.glide, note: S.restoreNote || [], water: Object.assign({}, S.sh.water), counters: counters() },
  log: () => S.sh ? S.sh.ledger.log() : [], audit: auditNow, mesh: () => S.mesh, rackSpot, pack: () => save(), core: CORE, startCarryUp, plankPos: () => { const v = new T.Vector3(); S.mesh.getWorldPosition(v); return { x: v.x, y: v.y, z: v.z, visible: S.mesh.visible, parent: S.mesh.parent && S.mesh.parent.name }; }, dockSpot: id => dockSpot({ id }) };
})(typeof window !== 'undefined' ? window : globalThis);
