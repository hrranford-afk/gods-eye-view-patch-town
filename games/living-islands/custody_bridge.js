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

/* the putback clocks, all in seconds counted with dt: a missing or wrong errand is planned again after RETRY_S, a walk that has not arrived after WALK_S is planned again, and the whole putback ends after TOTAL_S whatever happens (a clock that is never reset) */
const PB = { RETRY_S: 1, WALK_S: 90, TOTAL_S: 180 };
function putbackDecide(p, dt) {
  const total = (p.total || 0) + dt; if (total > PB.TOTAL_S) return { act: 'terminal', total, retry: 0 };
  if (!p.hasPutLeg) { const r = (p.retry || 0) + dt; return r > PB.RETRY_S ? { act: 'replan', total, retry: 0 } : { act: 'wait', total, retry: r }; }
  if (p.t > PB.WALK_S) return { act: 'replan', total, retry: 0 };
  return { act: 'go', total, retry: 0 };
}
const CORE = { PB, putbackDecide, ID, BUILD, SOCKET, SOCK_PLACE, ROBOT_TOOL, ROBOT_CAP, PLANK_MASS, TOL, WATER, W, dist3, newShadow, auditCounts, reservedUnits, pack, unpack, waterNew, waterCheck, waterRain, waterDraw, waterLitres, waterFill, LED };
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
const LOW = () => root.LI_CUSTODY.low || null;   /* custody_arm.js (&custody=1&arm=low only) sets root.LI_CUSTODY.low; null on every other page, so every hook marked LOW is a no-op */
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
/* the plank is parented to the arm_tip node itself. The collector's body node is scaled unevenly (1.11, 1.07, 1.04) so the arm_tip's world matrix has a little shear; a plain parent change would bend the plank. The plank's local matrix is therefore set to inverse(arm_tip world) times the plank's world pose: its world pose is kept exactly (measured below) and, with the arm held still, it then moves rigidly with the robot. */
function mountOn(tip) {
  S.mesh.updateMatrixWorld(true); const W0 = S.mesh.matrixWorld.clone(); tip.updateWorldMatrix(true, false); const inv = tip.matrixWorld.clone().invert();
  if (S.mesh.parent) S.mesh.parent.remove(S.mesh); tip.add(S.mesh); S.mesh.matrixAutoUpdate = false; S.mesh.matrix.copy(inv).multiply(W0); S.mesh.matrixWorldNeedsUpdate = true; S.mesh.updateMatrixWorld(true);
}
function dismountToWorld() {
  S.mesh.updateMatrixWorld(true); const W = S.mesh.matrixWorld.clone(), V = X.V(); if (S.mesh.parent) S.mesh.parent.remove(S.mesh); V.group.add(S.mesh); V.group.updateWorldMatrix(true, false);
  const loc = V.group.matrixWorld.clone().invert().multiply(W); S.mesh.matrixAutoUpdate = true; loc.decompose(S.mesh.position, S.mesh.quaternion, S.mesh.scale); S.mesh.updateMatrixWorld(true);
}
const setWorld = (x, y, z, yaw, rx, rz) => { const V = X.V(); if (S.mesh.parent !== V.group || !S.mesh.matrixAutoUpdate) dismountToWorld(); S.mesh.position.set(x, y, z); S.mesh.rotation.set(rx || 0, yaw || 0, rz || 0, 'YXZ'); S.mesh.scale.set(1, 1, 1); S.mesh.visible = true; };

/* ---- the arm's reach, measured on the collector rig (probe on the real model: pad point at the end of arm_unfold, in the robot's own frame, metres), TUNING ---- */
const PAD0 = { lat: .405, fwd: 1.087, up: .273, head: .407, restLat: -.039, restFwd: .178, restUp: .526 };
/* the pad offsets above were probed at the robot's own drawn size. If the page draws the node larger (&polish=1, polish_robots.js: x1.25), the real finger meshes sit that much further out and up from the origin, so the lengths scale with the node (the heading does not). k is read from the node itself: its scale over the scale it had before polish (userData.polishBase), 1 when nothing rescaled it. The grip is still measured from the finger meshes; this only moves where the bench, the bracket and the stance are predicted. */
const dispK = () => { try { const nd = X.rt().node(armBot()); const b = nd && nd.userData && nd.userData.polishBase; return b ? nd.scale.x / b : 1; } catch (e) { return 1; } };
const PAD = {}; Object.keys(PAD0).forEach(k => Object.defineProperty(PAD, k, { enumerable: true, get: () => k === 'head' ? PAD0.head : PAD0[k] * dispK(), set: v => { PAD0[k] = k === 'head' ? v : v / dispK(); } }));   /* custody_arm.js (&arm=low) writes its own pad offsets; stored unscaled so the display scale still applies */
const ARMS = { family: 1, scout: 1 };   /* only these two robot kinds have an arm (camp_start.js ARMS) */
let TAB_C = PLANK.len / 2 + PLANK.tab.len / 2;   /* the tab's centre from the plank's centre, along the plank */
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const fwdOf = y => [Math.sin(y), Math.cos(y)], latOf = y => [Math.cos(y), -Math.sin(y)], uOf = psi => [Math.cos(psi), -Math.sin(psi)];
/* the robot origin and yaw that put the pad on (tx, tz) with the plank heading psi + 90 degrees (its +x axis points away from the robot) */
function stanceFor(tx, tz, psi) { const y = psi + Math.PI / 2 - PAD.head, f = fwdOf(y), l = latOf(y); return { x: tx - l[0] * PAD.lat - f[0] * PAD.fwd, z: tz - l[1] * PAD.lat - f[1] * PAD.fwd, yaw: y }; }
const tabOf = (cx, cz, psi) => { const u = uOf(psi); return { x: cx - u[0] * TAB_C, z: cz - u[1] * TAB_C }; };
/* free ground: the page's own exclusion circles (huts, sites, rocks), except the circle of the build the plank is going to (the robot must stand beside that one) */
function freeAt(x, z, r, site) { try { const ex = X.A().spots().S.ex; for (const o of ex) { if (site && hypot(o.x - site.x, o.z - site.z) < 1.5) continue; if (hypot(o.x - x, o.z - z) < o.r + r) return false; } return true; } catch (e) { return X.A().free(x, z, r); } }
const stanceOk = (s, L, site) => freeAt(s.x, s.z, .9, site) && X.A().slope(s.x, s.z) < .2 && X.A().H(s.x, s.z) > 1.1 && L.stores.every(o => hypot(o.x - s.x, o.z - s.z) > 1.4);
/* which robot does the job (the first one with an arm, fixed and saved) and how high its pad is when it stands level on its feet: the robot's own formula for its origin (camp_start.js levelY, the highest point under its feet) plus the measured pad height above that origin.
   The bench and the lining bracket are put at that height: the arm has ONE grab pose, so the supports are brought to the arm (the one component changed; ground-level pickup is out of its reach). */
function armBot() { const pz = S.sh && S.sh.pose; if (pz && pz.armBot !== undefined) return pz.armBot; try { for (const r of X.rt().robots()) if (ARMS[r.kind] && r.ready) { if (S.sh) S.sh.pose = Object.assign(S.sh.pose || {}, { armBot: r.id }); return r.id; } } catch (e) { /* not ready yet */ } return -1; }
function padY(st) { const i = armBot(); let y = null; try { y = i >= 0 ? X.rt().levelY(i, st.x, st.z, st.yaw) : null; } catch (e) { y = null; } return y === null || y === undefined ? null : y + PAD.up; }
/* ---- where the rack stands: found once near the plank heap, on free ground with a free stance for the arm, then fixed (the same every load) ---- */
function rackSpot() {
  if (S.rack) return S.rack; const L = X.layout(), st = L.stores[0], others = L.stores.slice(1), psi0 = Math.atan2(L.tan[0], L.tan[1]) + Math.PI / 2; let best = null, bs = 1e9;
  for (let r = 2.2; r <= 3.8; r += .4) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r, h = X.A().H(x, z);
    if (!(h > 1.1 && h < 4.5 && X.A().slope(x, z) < .12 && X.A().free(x, z, 1.4) && others.every(o => hypot(o.x - x, o.z - z) > 2.6) && hypot(x - L.pad.x, z - L.pad.z) > 3)) continue;
    for (const dp of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) { const psi = psi0 + dp, tb = tabOf(x, z, psi), s = stanceFor(tb.x, tb.z, psi); if (!stanceOk(s, L)) continue; const sc = r + hypot(s.x - L.post.x, s.z - L.post.z) * .05 + (dp ? .3 : 0); if (sc < bs) { bs = sc; best = { x, z, yaw: psi }; } } }
  if (!best) best = { x: st.x + 2.4 * L.tan[0], z: st.z + 2.4 * L.tan[1], yaw: psi0 };
  S.rack = best; return S.rack;
}
function layRack() {
  const r = rackSpot(), g = S.rackMesh; if (!g) return; const top = plankRestY() - PLANK.th / 2, g0 = gy(r.x, r.z); g.position.set(r.x, g0, r.z); g.rotation.y = r.yaw; g.visible = true;
  g.children.forEach((c, i) => { const h = Math.max(.05, top - g0); c.scale.y = h; c.position.set((i ? .32 : -.32), h / 2, 0); });
}
const rackStance = () => { const rk = rackSpot(), tb = tabOf(rk.x, rk.z, rk.yaw); return stanceFor(tb.x, tb.z, rk.yaw); };
const plankRestY = () => { if (LOW()) return LOW().restY(rackSpot()); const y = padY(rackStance()); return y === null ? gy(rackSpot().x, rackSpot().z) + .3 : y; };   /* the plank's centre lies at the height of the pad when the robot stands level at the bench, so the arm can reach it */

/* ---- what the ledger says, drawn: every frame the one mesh is put where the ledger says the plank is ---- */
function dockSpot(Lnd) {
  const bd = bdPage(), l = bd && bd.landings().find(q => q.id === (Lnd && Lnd.id)); if (!l || !l.berth) return null;
  let dx = l.x - l.berth.x, dz = l.z - l.berth.z; const d = hypot(dx, dz) || 1; dx /= d; dz /= d;
  let t = 1.5; const tide = X.C().tide(); while (t < 9 && X.A().H(l.x + dx * t, l.z + dz * t) - tide < .35) t += .5;   /* up the beach from the landing to the first dry ground */
  return { x: l.x + dx * t, z: l.z + dz * t, yaw: Math.atan2(dx, dz) + Math.PI / 2, berth: l.berth, land: l };
}
function drawPlank() {
  if (!S.sh || !S.mesh) return; { const tb = S.mesh.getObjectByName('grip_tab'), k = dispK(); if (tb && Math.abs(tb.scale.z - k) > 1e-6) tb.scale.z = k; } const pl = where(); if (!pl) { S.mesh.visible = false; return; }
  if (S.glide) return;   /* the glide moves it */
  if (LOW() && LOW().holds()) return;   /* low pose: the tender's hoist is carrying it */
  if (pl === 'water') return;   /* floatPose (called from the float loop) puts it on the water */
  if (pl === 'tender') {
    const bd = bdPage(), md = bd && bd.mounted && bd.mounted(); if (!md) { S.mesh.visible = false; return; }
    if (S.mesh.parent !== md) md.add(S.mesh); S.mesh.visible = md.visible !== false; S.mesh.position.set(0, .29, 0); S.mesh.rotation.set(0, 0, 0, 'YXZ'); return;
  }
  if (pl === 'dock') { const d = S.sh.pose && S.sh.pose.dock; if (d && !S.carry) setWorld(d.x, d.raft && LOW() ? LOW().raftTop() + PLANK.th / 2 : gy(d.x, d.z) + PLANK.th / 2 + .02, d.z, d.yaw); return; }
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
  const lo = LOW(); if (lo && lo.unloadStart) { const q = lo.unloadStart(r, Lnd, keep); if (q) return q; }   /* low pose: the tender's hoist lifts it to the landing raft first; this call comes back (null) when the plank rests on the raft */
  const ds = dockSpot(Lnd), bs = bdPage().state(); if (!ds) { S.refusal = 'no landing under the boat'; return keep(); }
  const m = { berthDist: hypot(bs.b.x - ds.berth.x, bs.b.z - ds.berth.z), landR: ds.land.r, speed: bs.u, supportY: lo && lo.unloadStart && Lnd.id === 'beach' ? lo.raftTop() : X.A().H(ds.x, ds.z), tide: X.C().tide() };
  try { S.sh.ledger.transfer({ id: ID, to: 'dock', witness: W.dock(m), cause: lo && lo.unloadStart && Lnd.id === 'beach' ? lo.unloadCause(Lnd) : 'the tender is at the ' + Lnd.id + ' landing; the plank is lifted onto the dock' }); }
  catch (e) { S.refusal = 'not unloaded: ' + e.message; return keep(); }
  S.refusal = ''; const w = new T.Vector3(); S.mesh.getWorldPosition(w); const q = new T.Quaternion(); S.mesh.getWorldQuaternion(q); const e = new T.Euler().setFromQuaternion(q, 'YXZ');
  const onRaft = lo && lo.unloadStart && Lnd.id === 'beach' && lo.dockPose();
  S.sh.pose = Object.assign(S.sh.pose || {}, { dock: onRaft || { x: ds.x, z: ds.z, yaw: ds.yaw } });
  if (onRaft) { const st0 = Object.assign({}, r.stock); st0.planks -= 1; return Object.assign({}, r, { stock: st0, moved: r.moved - 1 }); }   /* low pose: it is already on the raft, there is nothing to glide */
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
  S.carry = null; S.glide = null; S.refusal = ''; S.job = null; S.sock = null; if (LOW() && LOW().reset) LOW().reset(); try { const sim = X.simR(); if (sim) sim.robots.forEach(r => { delete r.armHold; delete r.grip; delete r.level; delete r.armPose; }); if (S.mesh && (S.mesh.parent !== X.V().group || !S.mesh.matrixAutoUpdate)) dismountToWorld(); } catch (e) { /* none yet */ }
  if (cust) { try { S.sh = unpack(cust); S.restoreNote = S.sh.note.slice(); } catch (e) { S.errs.push('custody save refused: ' + e.message); S.sh = newShadow(); S.restoreNote = ['the custody save was refused, a fresh ledger started']; } }
  else S.sh = newShadow();
  S.restored = true; if (S.mesh) S.mesh.visible = false;
}

/* ---- the developer overlay (&custody=1&dev=1): the ledger state, the plank's place and the log ---- */
function devDraw() {
  if (!S.dev) { const d = document.createElement('div'); d.id = 'custody-dev'; d.style.cssText = 'position:fixed;left:8px;top:64px;z-index:40;width:330px;max-height:52vh;overflow:hidden;background:rgba(20,16,10,.78);color:#f1e7c8;font:11px/1.35 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre-wrap'; document.body.appendChild(d); S.dev = d; }
  const L = S.sh.ledger, it = L.item(ID), job = L.jobs()[0], c = counters(), lg = L.log().slice(-7);
  S.dev.textContent = ['CUSTODY (dev)  ' + (it ? ID + ' @ ' + it.place : 'no plank yet'), 'job: ' + (job ? job.id + ' ' + job.phase + ' ' + job.status : '-') + '   stage: ' + (L.builds()[0] ? L.builds()[0].stage : '-') + (S.job ? '\nrobot phase ' + S.job.phase + (S.job.m && num(S.job.m.anchorDistance) ? '  pad-strap ' + (S.job.m.anchorDistance * 100).toFixed(1) + ' cm' : '') + (S.job.m && num(S.job.m.horiz) ? '  plank-socket ' + (S.job.m.horiz * 100).toFixed(1) + ' cm' : '') + (S.job.stuck ? '\nSTUCK: ' + S.job.stuck : '') : ''),
    'stock planks ' + c.stock.planks + '  boat ' + c.boatLoad.planks + '  hand ' + c.hand.length + '  placed ' + c.placed + '  derived ' + LED.stockCounts(L).planks,
    'audit: ' + (S.probs.length ? S.probs.join('; ') : 'ok') + (S.refusal ? '\nrefused: ' + S.refusal : ''), 'water ' + waterLitres(S.sh.water).toFixed(1) + ' L, overflow ' + (S.sh.water.overflowMl / 1000).toFixed(1) + ' L' + (S.sh.water.catching ? '' : ' (no gutter yet)'), '-- log'].concat(lg.map(e => e.n + ' ' + e.type + ' ' + (e.from || '') + (e.to ? '>' + e.to : '') + (e.phase ? ' ' + e.phase : '') + ' | ' + e.cause.slice(0, 40))).join('\n');
}

/* ====================================================================== PHASE 2: the measured grip and a real carry ======================================================================
   A family collector (the easy start's carrier 0 has an arm; the roller beside it has none) walks to a stance, unfolds its arm, and the page MEASURES: where the pad between the two fingers is in the world (arm_tip and
   the finger meshes of the real rig, scale and ground tilt included) against the plank's grip strap; the robot is nudged by that error until they agree; the fingers close until the measured gap equals the strap's thickness.
   Only then the ledger is asked (engage, transfer). The plank is then parented to the arm_tip node and moves with it. Nothing here is a clip, a timer or a flag set by a finished animation. */
const tabScale = () => { const t = S.mesh && S.mesh.getObjectByName('grip_tab'); return t ? t.scale.z : 1; };
/* the strap's thickness, read from the mesh as drawn. With the robots drawn x1.25 (&polish=1) the fingers close no further than 1.25 times their normal minimum gap (17.6 mm against the 16 mm strap), so the strap is drawn 1.25 times as thick (dispK) and the grip is measured against that: the witness still compares the measured finger gap with the strap and refuses a gap that is not equal to it */
let TAB_T = null;   /* set by custody_arm.js (&arm=low) through setTab; null = the strap as drawn */
const tabT = () => TAB_T !== null ? TAB_T : PLANK.tab.th * tabScale();
function extOf(f) {   /* the extents of a finger mesh in its parent's (arm_tip's) space */
  const g = f.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox; f.updateMatrix(); const e = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { const v = new T.Vector3(x, y, z).applyMatrix4(f.matrix); e[0] = Math.min(e[0], v.x); e[1] = Math.max(e[1], v.x); e[2] = Math.min(e[2], v.y); e[3] = Math.max(e[3], v.y); e[4] = Math.min(e[4], v.z); e[5] = Math.max(e[5], v.z); }
  return { minX: e[0], maxX: e[1], minY: e[2], maxY: e[3], minZ: e[4], maxZ: e[5] };
}
function rigOf(node) {   if (LOW()) return LOW().rig(node);   /* live measurement of the gripper in the world: pad point, gap between the finger faces, the arm_tip's axes */
  if (!node) return null; node.updateMatrixWorld(true); const tip = node.getObjectByName('arm_tip'), fl = node.getObjectByName('finger_l'), fr = node.getObjectByName('finger_r'); if (!tip || !fl || !fr) return null;
  const a = extOf(fl), b = extOf(fr), hi = a.minX > b.minX ? a : b, lo = a.minX > b.minX ? b : a, sc = new T.Vector3(); tip.getWorldScale(sc);
  const padL = new T.Vector3((hi.minX + lo.maxX) / 2, (hi.minY + hi.maxY + lo.minY + lo.maxY) / 4, (hi.minZ + hi.maxZ + lo.minZ + lo.maxZ) / 4), pad = tip.localToWorld(padL.clone());
  return { tip, pad, gap: (hi.minX - lo.maxX) * sc.x, fwd: new T.Vector3(0, 0, 1).transformDirection(tip.matrixWorld), side: new T.Vector3(1, 0, 0).transformDirection(tip.matrixWorld) };
}
function plankGeom() {
  S.mesh.updateMatrixWorld(true); const tab = S.mesh.getObjectByName('grip_tab'), tabW = tab.getWorldPosition(new T.Vector3()), c = S.mesh.getWorldPosition(new T.Vector3());
  return { tabW, c, nz: new T.Vector3(0, 0, 1).transformDirection(S.mesh.matrixWorld), ux: new T.Vector3(1, 0, 0).transformDirection(S.mesh.matrixWorld), bottom: new T.Box3().setFromObject(S.mesh.getObjectByName('plank_body')).min.y };
}
const angDeg = (a, b) => Math.acos(clampN(Math.abs(a.dot(b)), 0, 1)) * 180 / Math.PI;
const boxGap = (a, b) => { const dx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, 0), dy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y, 0), dz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z, 0); return hypot(dx, dy, dz); };
const nodeOf = i => { try { return X.rt().node(i); } catch (e) { return null; } };
const simRobot = i => { const s = X.simR(); return s && s.robots[i]; };
const tiltOf = node => Math.max(Math.abs(node.rotation.x), Math.abs(node.rotation.z));
/* the route a robot walks: the page's exclusion circles (huts, rocks, sites) are obstacles, except a circle the route starts or ends inside (the yard itself, the site itself); water and steep ground are obstacles too.
   A straight line if it is clear, else a coarse A-star on a one metre grid, pulled tight. null = no route. */
function obstaclesFor(x0, z0, x1, z1) { let ex = []; try { ex = X.A().spots().S.ex; } catch (e) { ex = []; } return ex.filter(o => hypot(o.x - x0, o.z - z0) >= o.r + .3 && hypot(o.x - x1, o.z - z1) >= o.r + .3); }
function planRoute(x0, z0, x1, z1, rad) {
  const ex = obstaclesFor(x0, z0, x1, z1), tide = X.C().tide(), bad = (x, z) => ex.some(o => hypot(o.x - x, o.z - z) < o.r + rad) || X.A().H(x, z) < tide + .25;
  const los = (a, b) => { const d = hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / .5)); for (let k = 1; k <= n; k++) if (bad(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false; return true; };
  const A0 = { x: x0, z: z0 }, B0 = { x: x1, z: z1 }; if (los(A0, B0)) return [B0];
  const pad = 14, minx = Math.min(x0, x1) - pad, minz = Math.min(z0, z1) - pad, W = Math.ceil((Math.abs(x1 - x0) + 2 * pad)), Hh = Math.ceil((Math.abs(z1 - z0) + 2 * pad)), id = (i, j) => j * W + i, cx = i => minx + i + .5, cz = j => minz + j + .5;
  const si = clampN(Math.floor(x0 - minx), 0, W - 1), sj = clampN(Math.floor(z0 - minz), 0, Hh - 1), ei = clampN(Math.floor(x1 - minx), 0, W - 1), ej = clampN(Math.floor(z1 - minz), 0, Hh - 1);
  const g = new Map(), from = new Map(), open = [[0, si, sj]], seen = new Set(); g.set(id(si, sj), 0); let guard = 0, found = false;
  while (open.length && guard++ < 60000) { open.sort((p, q) => p[0] - q[0]); const [, i, j] = open.shift(), k = id(i, j); if (seen.has(k)) continue; seen.add(k); if (i === ei && j === ej) { found = true; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= Hh) continue; if ((ni !== ei || nj !== ej) && bad(cx(ni), cz(nj))) continue; const nk = id(ni, nj), c = g.get(k) + (di && dj ? 1.414 : 1); if (!g.has(nk) || c < g.get(nk)) { g.set(nk, c); from.set(nk, k); open.push([c + hypot(ni - ei, nj - ej), ni, nj]); } } }
  if (!found) return null; const cells = []; for (let k = id(ei, ej); k !== undefined; k = from.get(k)) { cells.push({ x: cx(k % W), z: cz(Math.floor(k / W)) }); if (k === id(si, sj)) break; } cells.reverse(); cells[cells.length - 1] = B0;
  const out = []; let cur = A0, idx = 0; while (idx < cells.length) { let far = idx; for (let q = cells.length - 1; q >= idx; q--) if (los(cur, cells[q])) { far = q; break; } out.push(cells[far]); cur = cells[far]; idx = far + 1; }
  return out;
}
const routeBlocked = (x0, z0, pts, rad) => { const ex = obstaclesFor(x0, z0, pts[pts.length - 1].x, pts[pts.length - 1].z); let b = 0, a = { x: x0, z: z0 }; for (const q of pts) { const d = hypot(q.x - a.x, q.z - a.z), n = Math.max(1, Math.ceil(d / .5)); for (let k = 1; k <= n; k++) { const x = a.x + (q.x - a.x) * k / n, z = a.z + (q.z - a.z) * k / n; if (ex.some(o => hypot(o.x - x, o.z - z) < o.r + rad)) b++; } a = q; } return b; };
const hasJob = () => S.sh && S.sh.ledger.jobs().some(j => j.status === 'active');

/* where the plank goes: a lining bracket, two small posts in the gap between two staves, plank lying through the gap on them, the arm's grip strap outside the ring */
function socketPose() {
  if (S.sock) return S.sock; const sp = X.A().spots(), p = sp && sp.build && sp.build[BUILD]; if (!p) return null; const site = X.siteOf(BUILD), L = X.layout(), yaw = site.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw); let best = null, bs = -9;
  for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, ro = [Math.cos(a) * cy + Math.sin(a) * sy, -Math.cos(a) * sy + Math.sin(a) * cy], toYard = [L.post.x - p.x, L.post.z - p.z], dl = hypot(toYard[0], toYard[1]) || 1, sc = (ro[0] * toYard[0] + ro[1] * toYard[1]) / dl;
    const u = [-ro[0], -ro[1]], psi = Math.atan2(-u[1], u[0]), cx = p.x + ro[0] * .95, cz = p.z + ro[1] * .95, tb = tabOf(cx, cz, psi), s = stanceFor(tb.x, tb.z, psi); if (!stanceOk(s, L, p)) continue; if (sc > bs) { bs = sc; best = { i, ro, psi, cx, cz, stance: s, p, yaw }; } }
  if (!best) return null; S.sock = best; return best;
}
const sockY = k => { if (LOW()) return LOW().sockY(k); const y = padY(k.stance); return y === null ? gy(k.stance.x, k.stance.z) + .3 : y; };
function layBracket() {
  const b = X.ph().b, s = X.A().S(), show = !!((b && b.id === BUILD && b.stage >= 3) || s.build === BUILD) && !!S.sh.ledger.item(ID); if (!S.bracket) return; S.bracket.visible = false; if (!show) return;
  const k = socketPose(); if (!k) return; S.bracket.visible = true; const top = sockY(k) - PLANK.th / 2;
  S.bracket.children.forEach((c, i) => { const r = i ? 1.4 : .6, x = k.p.x + k.ro[0] * r, z = k.p.z + k.ro[1] * r, g0 = gy(x, z), h = Math.max(.05, top - g0); c.position.set(x, g0 + h / 2, z); c.scale.set(1, h, 1); c.rotation.y = -k.psi; });
}
function buildBracket() { const g = new T.Group(); g.name = 'lining_bracket'; const m = new T.MeshStandardMaterial({ color: new T.Color(0x6b5a44).convertSRGBToLinear(), roughness: .9, flatShading: true }); for (let i = 0; i < 2; i++) { const c = new T.Mesh(new T.BoxGeometry(.14, 1, .22), m); c.name = 'bracket_post'; g.add(c); } g.visible = false; return g; }
const stavesMinClear = k => {   /* the gap between the two staves beside the socket: plank half width and the staves' half widths, measured in the plan view */
  const site = X.siteOf(BUILD), yaw = site.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), g = S.mesh.getWorldPosition(new T.Vector3()), u = [Math.cos(k.psi), -Math.sin(k.psi)]; let mc = 9;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, sx = k.p.x + Math.cos(a) * 1.3 * cy + Math.sin(a) * 1.3 * sy, sz = k.p.z - Math.cos(a) * 1.3 * sy + Math.sin(a) * 1.3 * cy, t = clampN(((sx - g.x) * u[0] + (sz - g.z) * u[1]), -PLANK.len / 2, PLANK.len / 2), qx = g.x + u[0] * t, qz = g.z + u[1] * t; mc = Math.min(mc, hypot(sx - qx, sz - qz) - hypot(.05, .225) - PLANK.wid / 2); }
  return mc;
};

const J = { cur: null };   /* the one job (S.job) */
function jobLog(msg) { if (S.job) { S.job.notes.push(msg); if (S.job.notes.length > 12) S.job.notes.shift(); } }
function nudge(o, dx, dz, dyaw) { const e = o.e, L = e.legs[Math.min(e.i, e.legs.length - 1)]; if (!L) return; L.x += dx; L.z += dz; e.x += dx; e.z += dz; if (L.yaw !== undefined) { L.yaw += dyaw; e.yaw = L.yaw; } }
const endAct = o => { o.e.t = 1e9; };   /* the act wait ends because the page measured what it was waiting for (never because time passed) */
function clearFlags(i) { const r = simRobot(i); if (r) { delete r.armHold; delete r.grip; delete r.level; delete r.armPose; } }
function candidateRobot() { const sim = X.simR(); if (!sim) return -1; const ab = armBot(); for (const i of X.freeRobots(true)) { const r = sim.robots[i]; if (r && i === ab && ARMS[r.kind] && r.charge > .5 && nodeOf(i)) return i; } return -1; }
function wantJob() { const b = X.ph().b; if (!b || b.id !== BUILD || X.isDone(b)) return false; return X.wantUnit(b, X.planFor(b.id)) === 'planks' && where() === 'yard_bay' && !hasJob(); }
/* an old save without the plank: the first stock plank given its id, once, when the cistern wants it (the approved migration of the contract, section 1) */
function migrateIfNeeded() {
  const b = X.ph().b, pz = S.sh.pose || {}; if (!b || b.id !== BUILD || S.sh.ledger.item(ID) || pz.migrated) return; if (X.wantUnit(b, X.planFor(b.id)) !== 'planks') return; const op = X.ph().op; if (op && op.on && !X.A().S().dockDone) return;
  if ((X.stockOf().planks || 0) < 1) return; S.sh.ledger.addItem({ id: ID, kind: 'plank', mass: PLANK_MASS, place: 'yard_bay', cause: 'migration, once: a plank of the stock gets its id when the cistern first wants one' }); S.sh.pose = Object.assign(S.sh.pose || {}, { migrated: true });
}
function startJob() {
  const i = candidateRobot(); if (i < 0) return; const L = S.sh.ledger, r = simRobot(i), rid = 'carrier' + i, rk = rackSpot(), sk = socketPose(); if (!sk) return;
  const tb = tabOf(rk.x, rk.z, rk.yaw), pick = stanceFor(tb.x, tb.z, rk.yaw), site = sk.stance, n = (S.jobN || 0) + 1, jobId = 'job-' + n;
  if (!L.robots().some(q => q.id === rid)) L.registerRobot({ robotId: rid, tool: ROBOT_TOOL, capacity: ROBOT_CAP, cause: 'robot ' + i + ' is a family collector: an arm with padded fingers' });
  if (!L.builds().some(q => q.id === BUILD)) L.defineBuild({ buildId: BUILD, stages: [{ name: 'Lining', sockets: { [SOCKET]: 'plank' } }], cause: 'the easy cistern: the lining stage owns the one plank' });
  S.jobN = n;   /* a job id is used once, even if the job is refused */
  const r1 = planRoute(r.x, r.z, pick.x, pick.z, .6), r2 = planRoute(pick.x, pick.z, site.x, site.z, 1);   /* the way out and the way back with the plank */
  if (!r1 || !r2) { S.refusal = 'job not started: no clear route ' + (!r1 ? 'to the bench' : 'from the bench to the cistern'); S.noJobUntil = S.t + 8; return; }
  const m = { blocked: routeBlocked(r.x, r.z, r1, .6), slope: X.A().slope(pick.x, pick.z), charge: r.charge };
  L.createJob({ jobId, itemId: ID, robotId: rid, dest: SOCK_PLACE, cause: 'the lining stage wants its plank: robot ' + i + ' reserves it (a reservation is not possession)' });
  try { L.advance({ jobId, phase: 'approach', witness: W.approach(m), cause: 'robot ' + i + ' sets off to the bench: route blocked ' + m.blocked + ', slope ' + m.slope.toFixed(2) + ', charge ' + m.charge.toFixed(2) }); }
  catch (e) { L.abortJob({ jobId, cause: 'approach refused: ' + e.message }); S.refusal = 'job refused: ' + e.message; S.noJobUntil = S.t + 6; return; }
  const legs = r1.slice(0, -1).map(q => ({ x: q.x, z: q.z })).concat([{ x: pick.x, z: pick.z }, { x: pick.x, z: pick.z, act: 'cgrab', dur: 1e9, yaw: pick.yaw }], r2.slice(0, -1).map(q => ({ x: q.x, z: q.z })), [{ x: site.x, z: site.z }, { x: site.x, z: site.z, act: 'cplace', dur: 1e9, yaw: site.yaw }]);
  const o = X.borrow(i, legs, 'ferry', { custody: true }); if (!o) { L.abortJob({ jobId, cause: 'no robot could be lent' }); return; }
  S.job = { id: jobId, i, rid, simRef: simRobot(i), phase: 'walk', pick, site, sk, rk, r1, r2, t: 0, last: null, still: 0, ctl: 0, notes: [], stuck: '', m: {}, tabAtAlign: null }; jobLog('reserved, approach witnessed, robot ' + i + ' walking');
}
function errandOf(j) { const o = X.P.err[j.i]; return o && o.custody ? o : null; }
function stillCheck(p, dt) { const j = S.job; if (j.last && p.distanceTo(j.last) < .0004) j.still += dt; else j.still = 0; j.last = p.clone(); return j.still > .35; }   /* still = moved less than 0.4 mm since the last frame, for a third of a second */
function jobTick(dt) {
  const L = S.sh.ledger; let j = S.job;
  if (!j) { migrateIfNeeded(); S.spawnT = (S.spawnT || 0) + dt; if (S.spawnT > 1 && (!S.noJobUntil || S.t > S.noJobUntil) && wantJob()) { S.spawnT = 0; SOFT(startJob, 'startJob'); } else if (S.spawnT > 1) S.spawnT = 0; if (!S.job) { S.sh.ledger.jobs().forEach(q => { if (q.status === 'active' && q.phase === 'release' && !S.job) finishReturnAfterLoad(q); }); } return; }
  const o = errandOf(j), node = nodeOf(j.i), job = L.job(j.id); j.t += dt;
  if (!job || job.status !== 'active') { clearFlags(j.i); S.job = null; return; }
  if (j.phase === 'return') { if (node) returnStep(j, o, node, simRobot(j.i)); return; }   /* the errand ends by itself after the release; the return is witnessed from the arm once the robot is free */
  if (!o || !node) return lostErrand(j, o, dt);
  const sr = simRobot(j.i), e = o.e, leg = e.legs[Math.min(e.i, e.legs.length - 1)], atAct = e.working && leg && leg.act; j.lastX = sr.x; j.lastZ = sr.z; j.lastYaw = sr.yaw; j.lastGrip = sr.grip;   /* where the carrier stood last frame (used if the camp is rebuilt under it) */
  if (j.phase === 'walk') { if (atAct === 'cgrab') { j.phase = 'unfold'; j.t = 0; sr.level = true; jobLog('at the bench: feet down, arm unfolding'); } return; }
  if (j.phase === 'unfold' || j.phase === 'align') {
    const rg = rigOf(node), pg = plankGeom(); if (!rg) return; const reach = hypot(rg.pad.x - node.position.x, rg.pad.z - node.position.z), settled = stillCheck(rg.pad, dt) && reach > .6 && (sr.since || 0) > 3.65;   /* the unfold has run its course AND the pad has stopped moving */
    const err = rg.pad.distanceTo(pg.tabW), tabDeg = angDeg(pg.nz, rg.side); j.m = { anchorDistance: err, tabDeg, reach, settled, horiz: hypot(pg.tabW.x - rg.pad.x, pg.tabW.z - rg.pad.z), dy: pg.tabW.y - rg.pad.y };
    if (!settled) return; if (!sr.armHold) sr.armHold = true;   /* the arm is at the end of its travel (measured at rest): it stays there for the carry */
    const dxz = [pg.tabW.x - rg.pad.x, pg.tabW.z - rg.pad.z], dh = wrapA(Math.atan2(pg.ux.x, pg.ux.z) - Math.atan2(rg.fwd.x, rg.fwd.z)), dy = pg.tabW.y - rg.pad.y;
    if (err <= .035 && tabDeg <= 8) { const chs = []; for (const n of ['chassis', 'head', 'shell_l', 'shell_r', 'hopper']) { const q = node.getObjectByName(n); if (q) chs.push(new T.Box3().setFromObject(q)); } const pb = new T.Box3().setFromObject(S.mesh.getObjectByName('plank_body')), clr = Math.min(...chs.map(b => boxGap(b, pb)));
      try { L.advance({ jobId: j.id, phase: 'align', witness: W.align({ anchorDistance: err, tabDeg, settled, reach, clearance: clr }), cause: 'pad and strap agree: ' + (err * 100).toFixed(1) + ' cm apart, strap ' + tabDeg.toFixed(1) + ' degrees off the finger axis' }); }
      catch (e2) { S.refusal = 'align refused: ' + e2.message; j.stuck = S.refusal; return; }
      j.phase = 'engage'; j.tabAtAlign = pg.c.clone(); j.t = 0; j.settle = 0; sr.grip = 0; jobLog('aligned (' + (err * 100).toFixed(1) + ' cm)'); return; }
    j.ctl += dt; if (j.ctl < .3) return; j.ctl = 0; j.phase = 'align';
    if (Math.abs(dy) > .06 && hypot(dxz[0], dxz[1]) < .03) { j.stuck = 'the arm cannot reach: the strap is ' + (dy * 100).toFixed(0) + ' cm off the pad in height'; return; }
    nudge(o, clampN(dxz[0] * .6, -.12, .12), clampN(dxz[1] * .6, -.12, .12), clampN(dh * .6, -.08, .08)); j.last = null; j.still = 0; if (j.t > 40) j.stuck = 'the pad did not reach the strap in 40 s of measuring: ' + (err * 100).toFixed(1) + ' cm'; return;
  }
  if (j.phase === 'engage') {
    const rg = rigOf(node), pg = plankGeom(); if (!rg) return; const gap = rg.gap, tgt = tabT();
    if (gap > tgt + .0005) sr.grip = Math.min(1, (sr.grip || 0) + .5 * dt); else j.settle = (j.settle || 0) + dt;   /* close until the measured gap equals the strap's thickness */
    if (sr.grip >= 1 && gap > tgt + .0005) { j.stuck = 'the fingers cannot close on the strap: gap ' + (gap * 1000).toFixed(1) + ' mm'; return; }
    if (j.settle > .35) {
      const m = { gap, tabT: tgt, anchorDistance: rg.pad.distanceTo(pg.tabW), closeSettled: true, grip: sr.grip, drift: pg.c.distanceTo(j.tabAtAlign) }; j.m = m;
      if (!j.engaged) { try { L.advance({ jobId: j.id, phase: 'engage', witness: W.engage(m), cause: 'fingers closed on the strap: gap ' + (gap * 1000).toFixed(1) + ' mm = strap ' + (tgt * 1000).toFixed(0) + ' mm, nothing moved' }); j.engaged = true; }
        catch (e2) { S.refusal = 'engage refused: ' + e2.message; j.stuck = S.refusal; j.settle = 0; return; } }
      doTransfer(j, o, node, sr, rg); }
    return;
  }
  if (j.phase === 'carry') {
    const par = S.mesh.parent; if (par !== rigOf(node).tip) { S.refusal = 'the plank is not on the arm'; j.stuck = 'cargo detached'; } if (LOW() && atAct === 'cgrab' && (LOW().liftedClear() || j.t > 15)) endAct(o); if (atAct === 'cplace') { j.phase = 'dest'; j.t = 0; j.last = null; j.still = 0; jobLog('at the cistern: placing'); } return;
  }
  if (j.phase === 'dest') { destStep(j, o, node, sr, dt); return; }
  if (j.phase === 'open') { openStep(j, o, node, sr, dt); return; }
  if (j.phase === 'putback') { putbackStep(j, o, node, sr, dt); return; }
  if (j.phase === 'return') { returnStep(j, o, node, sr); return; }
}
function doTransfer(j, o, node, sr, rg) {
  const L = S.sh.ledger, b = X.ph().b, plan = X.planFor(b.id), tk = X.takeUnit(b, plan), st = Object.assign({}, X.stockOf());
  if (!tk.ok || tk.kind !== 'planks' || (st.planks || 0) < 1) { S.refusal = 'transfer refused: the build does not want a plank in a hand now'; j.stuck = S.refusal; return; }
  S.mesh.updateMatrixWorld(true); const was = S.mesh.matrixWorld.clone(); mountOn(rg.tip); let jump = 0; for (let k = 0; k < 16; k++) jump = Math.max(jump, Math.abs(S.mesh.matrixWorld.elements[k] - was.elements[k]));
  const m = { jump, mass: PLANK_MASS, capacity: ROBOT_CAP, tilt: tiltOf(node), charge: simRobot(j.i).charge }; j.m = Object.assign({}, j.m, { jump });
  try { L.advance({ jobId: j.id, phase: 'transfer', witness: W.transfer(m), cause: 'lifted in the fingers: the plank is now parented to the arm, world pose unchanged to ' + (jump * 1000).toFixed(2) + ' mm' }); }
  catch (e2) { dismountToWorld(); S.refusal = 'transfer refused: ' + e2.message; j.stuck = S.refusal; return; }
  st.planks--; X.A().patch({ stock: st }); X.ph().b = tk.b; X.A().renderUi();   /* one unit leaves the yard stock and is in a hand, in the same step the ledger moved the plank */
  const sk = j.sk, pathBlocked = routeBlocked(j.pick.x, j.pick.z, j.r2, 1), tm = { attached: S.mesh.parent === rg.tip, blocked: pathBlocked, slope: X.A().slope(j.site.x, j.site.z), charge: simRobot(j.i).charge };
  try { L.advance({ jobId: j.id, phase: 'travel', witness: W.travel(tm), cause: 'cargo attached to the arm, route to the cistern: ' + pathBlocked + ' blocked samples' }); }
  catch (e2) { S.refusal = 'travel refused: ' + e2.message; j.stuck = S.refusal; if (!startPutback(j, 'travel refused after the lift: taking the plank back to the bench')) { j.phase = 'putback'; j.t = 0; } return; }   /* the arm flags stay set on purpose: the plank is still on the arm */   /* the errand is still at cgrab: it is replaced by a real putback errand; if no robot can be lent yet jobTick retries every second */
  o.cargo = true; j.localM = S.mesh.matrix.clone(); j.phase = 'carry'; j.t = 0; if (!LOW()) endAct(o); jobLog('carrying: plank parented to the arm'); S.sh.pose = Object.assign(S.sh.pose || {}, { carried: true });
}
function destStep(j, o, node, sr, dt) {
  const L = S.sh.ledger, k = j.sk, pg = plankGeom(); const center = new T.Vector3(k.cx, sockY(k), k.cz), settled = stillCheck(pg.c, dt);
  const ex = center.x - pg.c.x, ez = center.z - pg.c.z, ey = center.y - pg.c.y, uT = [Math.cos(k.psi), -Math.sin(k.psi)], dh = wrapA(Math.atan2(uT[0], uT[1]) - Math.atan2(pg.ux.x, pg.ux.z)), horiz = hypot(ex, ez);
  j.m = { horiz, dy: ey, yawErr: dh, settled }; if (!settled) return;
  if (LOW() && horiz <= .02 && Math.abs(dh) <= .05 && !LOW().lowered()) return;   /* low pose: over the socket, the arm lowers the plank onto the bracket before the ledger is asked */
  if (horiz <= .02 && Math.abs(dh) <= .05) {
    const top = sockY(k) - PLANK.th / 2, bb = S.bracket.children.map(c => new T.Box3().setFromObject(c).max.y), supportErr = pg.bottom - Math.max(...bb), minClear = stavesMinClear(k);
    try { L.advance({ jobId: j.id, phase: 'align_dest', witness: W.align_dest({ socketFree: !L.items().some(q => q.place === SOCK_PLACE), clearance: minClear, yawErr: dh, minClear, supportErr }), cause: 'plank over the socket: ' + (horiz * 100).toFixed(1) + ' cm, yaw ' + dh.toFixed(3) + ', clear of the staves by ' + (minClear * 100).toFixed(0) + ' cm' }); }
    catch (e2) { S.refusal = 'align_dest refused: ' + e2.message; j.stuck = S.refusal; return; }
    try { L.advance({ jobId: j.id, phase: 'lower', witness: W.lower({ bottomErr: supportErr, tilt: tiltOf(node) }), cause: 'plank underside ' + (supportErr * 1000).toFixed(1) + ' mm from the bracket tops, resting on them' }); }
    catch (e2) { S.refusal = 'lower refused: ' + e2.message; j.stuck = S.refusal; return; }
    j.phase = 'open'; j.t = 0; jobLog('on the bracket: opening the fingers'); return;
  }
  j.ctl += dt; if (j.ctl < .3) return; j.ctl = 0; if (Math.abs(ey) > .05 && horiz < .03) { j.stuck = 'cannot lower to the socket: ' + (ey * 100).toFixed(0) + ' cm off in height'; return; }
  nudge(o, clampN(ex * .6, -.12, .12), clampN(ez * .6, -.12, .12), clampN(dh * .6, -.08, .08)); j.last = null; j.still = 0; if (j.t > 60) j.stuck = 'the plank did not reach the socket in 60 s: ' + (horiz * 100).toFixed(1) + ' cm';
}
function openStep(j, o, node, sr, dt) {
  const rg = rigOf(node), pg = plankGeom(), L = S.sh.ledger, k = j.sk; sr.grip = Math.max(0, (sr.grip || 0) - .8 * dt);
  if (rg.gap < tabT() + .004 && sr.grip > 0) return;   /* wait until the measured gap is wide open */
  const bb = S.bracket.children.map(c => new T.Box3().setFromObject(c).max.y), m = { bottomErr: pg.bottom - Math.max(...bb), tilt: tiltOf(node), gap: rg.gap, tabT: tabT() };
  dismountToWorld(); const q = S.mesh.getWorldPosition(new T.Vector3()), eu = new T.Euler().setFromQuaternion(S.mesh.getWorldQuaternion(new T.Quaternion()), 'YXZ');
  try { L.advance({ jobId: j.id, phase: 'release', completionId: 'release-' + j.id, witness: W.release(m), cause: 'fingers open (gap ' + (rg.gap * 1000).toFixed(0) + ' mm), the plank stays on the bracket' }); }
  catch (e2) { mountOn(rg.tip); S.refusal = 'release refused: ' + e2.message; j.stuck = S.refusal; sr.grip = 0; return; }
  S.sh.pose = Object.assign(S.sh.pose || {}, { site: { x: q.x, y: q.y, z: q.z, yaw: eu.y }, carried: false });
  const b = X.ph().b, pu = X.placeUnit(b, X.planFor(b.id)); if (pu.ok) { X.ph().b = pu.b; X.structSigReset(); X.puff(q.x, q.y + .3, q.z, 5, 'dust'); X.A().renderUi(); }   /* one unit placed, in the same step the ledger moved the plank to the socket */
  delete sr.armHold; delete sr.grip; o.cargo = false; j.phase = 'return'; j.t = 0; endAct(o); jobLog('released at the socket; unit placed');
}
function returnStep(j, o, node, sr) {
  if (X.P.err[j.i]) return; const rg = rigOf(node), r = simRobot(j.i), L = S.sh.ledger; if (!rg) return;
  const up = new T.Vector3(); node.getWorldPosition(up); const dx = rg.pad.x - up.x, dz = rg.pad.z - up.z, yaw = node.rotation.y, lat = dx * Math.cos(yaw) - dz * Math.sin(yaw), fwd = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  let cargo = 0; node.traverse(n => { if (n.name === ID) cargo++; });
  const m = { fold: hypot(lat - PAD.restLat, fwd - PAD.restFwd), cargo }; j.m = m;
  if (m.fold > TOL.fold) return;
  try { L.advance({ jobId: j.id, phase: 'return', witness: W.ret(m), cause: 'arm folded (pad ' + (m.fold * 100).toFixed(0) + ' cm from its rest place), nothing in the gripper' }); } catch (e2) { S.refusal = 'return refused: ' + e2.message; return; }
  clearFlags(j.i); S.job = null; jobLog('done');
}
/* a save loaded after the release: the robot errand is gone, the arm is stowed; the return is witnessed from the arm as it is now */
function finishReturnAfterLoad(q) {
  const node = nodeOf(+q.robotId.replace('carrier', '')); if (!node) return; const rg = rigOf(node); if (!rg) return; const up = new T.Vector3(); node.getWorldPosition(up); const dx = rg.pad.x - up.x, dz = rg.pad.z - up.z, yaw = node.rotation.y;
  let cargo = 0; node.traverse(n => { if (n.name === ID) cargo++; }); const fold = hypot(dx * Math.cos(yaw) - dz * Math.sin(yaw) - PAD.restLat, dx * Math.sin(yaw) + dz * Math.cos(yaw) - PAD.restFwd); if (fold > TOL.fold) return;
  try { S.sh.ledger.advance({ jobId: q.id, phase: 'return', witness: W.ret({ fold, cargo }), cause: 'save loaded after the release: the arm is folded, nothing in the gripper' }); } catch (e) { /* later */ }
}
/* the errand was taken away (a shelter order, a flat battery): before the grip nothing moved; after it the plank is carried back and set on the bench */
/* the camp was rebuilt under the carrier (a change of render detail makes a new camp, new robots, new nodes): the same carrier stands where the old one stood, the plank is hung on the new arm_tip with the same local matrix, so the world pose does not change, and the carry goes on */
function adoptRebuilt(j) {
  const sr = simRobot(j.i), node = nodeOf(j.i); if (!sr || !node || !j.localM || j.lastX === undefined) return false; const rg = rigOf(node); if (!rg) return false;
  sr.x = j.lastX; sr.z = j.lastZ; sr.yaw = j.lastYaw; const legs = j.phase === 'carry' ? (planRoute(j.lastX, j.lastZ, j.site.x, j.site.z, 1) || [j.site]).slice(0, -1).map(q => ({ x: q.x, z: q.z })).concat([{ x: j.site.x, z: j.site.z }, { x: j.site.x, z: j.site.z, act: 'cplace', dur: 1e9, yaw: j.site.yaw }]) : [{ x: j.site.x, z: j.site.z }, { x: j.site.x, z: j.site.z, act: 'cplace', dur: 1e9, yaw: j.site.yaw }];
  const o2 = X.borrow(j.i, legs, 'ferry', { custody: true }); if (!o2) return false; o2.cargo = true; sr.armHold = true; sr.level = true; if (j.lastGrip !== undefined) sr.grip = j.lastGrip;
  if (S.mesh.parent) S.mesh.parent.remove(S.mesh); rg.tip.add(S.mesh); S.mesh.matrixAutoUpdate = false; S.mesh.matrix.copy(j.localM); S.mesh.matrixWorldNeedsUpdate = true; S.mesh.updateMatrixWorld(true); j.simRef = sr; j.stuck = ''; jobLog('the camp was rebuilt: the carrier and the plank are where they were, the carry goes on'); return true;
}
function lostErrand(j, o, dt) {
  const L = S.sh.ledger, pl = where(); if (pl && pl.indexOf('gripper:') === 0 && simRobot(j.i) !== j.simRef && ['carry', 'dest', 'open'].indexOf(j.phase) >= 0) { if (adoptRebuilt(j)) return; if (!nodeOf(j.i)) return; }   /* the new camp is still loading its robots: wait */ if (pl === 'yard_bay') { try { L.abortJob({ jobId: j.id, cause: 'the robot was called away before it held the plank: nothing moved' }); } catch (e) { /* done */ } clearFlags(j.i); X.release(j.i); S.job = null; return; }
  if (pl && pl.indexOf('gripper:') === 0) { if (j.phase !== 'putback') { if (!startPutback(j, 'called away while carrying: taking the plank back to the bench')) { j.phase = 'putback'; j.t = 0; } } else pbTick(j, dt, false); }   /* a putback whose errand was taken away is planned again, not waited on */
}
/* the plank is on the arm and the job cannot go on: a real errand walks the robot to the bench and sets the plank down (the ledger's own abortJob with a witnessed place ends the job) */
function startPutback(j, msg) {
  const r = simRobot(j.i), rk = j.rk; if (!r || !rk) return false; const tb = tabOf(rk.x, rk.z, rk.yaw), pick = stanceFor(tb.x, tb.z, rk.yaw), rt2 = planRoute(r.x, r.z, pick.x, pick.z, 1) || [pick], legs = rt2.slice(0, -1).map(q => ({ x: q.x, z: q.z })).concat([{ x: pick.x, z: pick.z }, { x: pick.x, z: pick.z, act: 'cputback', dur: 1e9, yaw: pick.yaw }]);
  if (errandOf(j)) X.release(j.i);   /* the old errand (waiting at cgrab) is given up first */
  const o2 = X.borrow(j.i, legs, 'ferry', { custody: true }); if (!o2) return false; j.phase = 'putback'; j.t = 0; j.last = null; j.still = 0; j.ctl = 0; j.pbR = 0; jobLog(msg); return true;
}
/* one step of the putback clocks (putbackDecide, pure): 'go' means the walk is on, anything else has been dealt with */
function pbTick(j, dt, hasPutLeg) {
  const d = putbackDecide({ total: j.pbTotal, retry: j.pbR, t: j.t, hasPutLeg }, dt); j.pbTotal = d.total; j.pbR = d.retry;
  if (d.act === 'terminal') putbackTerminal(j); else if (d.act === 'replan') startPutback(j, 'putback planned again');
  return d.act;
}
/* the putback ran out of time: the plank is set on the bench where the rack says it belongs, measured there, and the job ends through the ledger's own abortJob; the robot is released */
function putbackTerminal(j) {
  const L = S.sh.ledger, rk = j.rk; setWorld(rk.x, plankRestY(), rk.z, rk.yaw); S.mesh.updateMatrixWorld(true); const pg = plankGeom(), horiz = hypot(rk.x - pg.c.x, rk.z - pg.c.z);
  try { L.abortJob({ jobId: j.id, witness: { stableSupport: horiz <= .02, place: 'yard_bay' }, cause: 'the putback ran out of time (' + PB.TOTAL_S + ' s): the plank was set on the yard bench and measured there (' + (horiz * 1000).toFixed(1) + ' mm off its place)' }); }
  catch (e2) { S.refusal = 'putback end refused: ' + e2.message; j.pbTotal = PB.TOTAL_S - PB.RETRY_S; return false; }   /* asked again one second later, never silently dropped */
  const b = X.ph().b, ab = X.abortUnit(b); if (ab.ok) X.ph().b = ab.b; const st = Object.assign({}, X.stockOf()); st.planks = (st.planks || 0) + 1; X.A().patch({ stock: st }); X.A().renderUi(); clearFlags(j.i); X.release(j.i); S.job = null; return true;
}
function putbackStep(j, o, node, sr, dt) {
  const e = o.e, leg = e.legs[Math.min(e.i, e.legs.length - 1)]; if (pbTick(j, dt, e.legs.some(l => l.act === 'cputback')) !== 'go') return;   /* walking the route legs is quiet; only an errand with no putback leg at all is planned again */
  if (!(e.working && leg && leg.act === 'cputback')) return; const L = S.sh.ledger, rk = j.rk, pg = plankGeom(), center = new T.Vector3(rk.x, plankRestY(), rk.z), settled = stillCheck(pg.c, dt);
  const ex = center.x - pg.c.x, ez = center.z - pg.c.z, uT = uOf(rk.yaw), dh = wrapA(Math.atan2(uT[0], uT[1]) - Math.atan2(pg.ux.x, pg.ux.z)), horiz = hypot(ex, ez); if (!settled) return;
  if (horiz > .02 || Math.abs(dh) > .05) { j.ctl = (j.ctl || 0) + dt; if (j.ctl > .3) { j.ctl = 0; nudge(o, clampN(ex * .6, -.12, .12), clampN(ez * .6, -.12, .12), clampN(dh * .6, -.08, .08)); j.last = null; j.still = 0; } return; }
  if (LOW() && !LOW().lowered()) return;   /* low pose: the arm sets it down first */
  const rg = rigOf(node); sr.grip = Math.max(0, (sr.grip || 0) - .8 * dt); if (rg.gap < tabT() + .004 && sr.grip > 0) return;
  const bb = new T.Box3().setFromObject(S.rackMesh.children[0]).max.y;
  dismountToWorld();
  try { L.abortJob({ jobId: j.id, witness: { stableSupport: true, place: 'yard_bay' }, cause: 'called away: the plank was carried back and set down on the yard bench (underside ' + ((pg.bottom - bb) * 1000).toFixed(1) + ' mm from the sleepers)' }); }
  catch (e2) { mountOn(rg.tip); S.refusal = 'put back refused: ' + e2.message; return; }
  const b = X.ph().b, ab = X.abortUnit(b); if (ab.ok) X.ph().b = ab.b; const st = Object.assign({}, X.stockOf()); st.planks = (st.planks || 0) + 1; X.A().patch({ stock: st }); X.A().renderUi(); clearFlags(j.i); endAct(o); S.job = null;
}
/* the stage gate: at the lining stage the plank must be installed at its socket in the ledger, installed by the held press that sets the stage (the player's hand is the fastening) */
function gate(b, plan, act) {
  if (b.id !== BUILD || act !== 'hold') return true; const a = X.activeIdx(b); if (a < 0 || plan.kinds[a].indexOf('planks') < 0) return true; const L = S.sh.ledger, pl = where();
  const why = t => { S.refusal = t; X.A().toast(t, 4200); return false; };
  if (pl === 'installed:' + BUILD + ':' + SOCKET) { try { if (L.builds()[0].stage < 1) L.advanceStage({ buildId: BUILD, cause: 'the lining stage has its plank installed' }); } catch (e) { return why(e.message); } return true; }
  if (pl !== SOCK_PLACE) return why('The lining plank is not on its bracket yet.');
  const pg = plankGeom(), k = socketPose(), center = new T.Vector3(k.cx, sockY(k), k.cz), uT = [Math.cos(k.psi), -Math.sin(k.psi)], dh = wrapA(Math.atan2(uT[0], uT[1]) - Math.atan2(pg.ux.x, pg.ux.z)), bb = Math.max(...S.bracket.children.map(c => new T.Box3().setFromObject(c).max.y));
  try { L.install({ itemId: ID, completionId: 'install-' + ID, witness: W.install({ holdDone: true, poseErr: hypot(center.x - pg.c.x, center.z - pg.c.z), yawErr: dh, bottomErr: pg.bottom - bb }), cause: 'fastened by the held press that sets the lining stage' }); L.advanceStage({ buildId: BUILD, cause: 'the lining stage has its plank installed' }); }
  catch (e) { return why('The plank is not fastened: ' + e.message); }
  return true;
}

/* ====================================================================== PHASE 3: the cistern's water ======================================================================
   The finished cistern has a gutter from the hut roof, an inlet on its lid, a sight gauge and an overflow spout, all drawn. Its water is a saved volume in whole millilitres (a separate ledger from material stock): it rises only when the
   game's own weather is showers, rain or storm AND the gutter is there (the cistern is finished); at the capacity the rest runs out of the spout and is counted as overflow; rained = stored + overflow + drawn, always.
   Nothing in the game draws water yet: the one way out is waterDraw with a named use and a real volume, left unwired. */
function buildWaterMeshes() {
  const g = new T.Group(); g.name = 'cistern_water'; const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: new T.Color(c).convertSRGBToLinear(), roughness: .8, metalness: .1, flatShading: true }, o || {}));
  const mk = (name, geo, m) => { const q = new T.Mesh(geo, m); q.name = name; q.castShadow = true; g.add(q); return q; };
  mk('gutter', new T.BoxGeometry(1, .1, .24), mat(0x9aa4a8)); mk('gutter_post_a', new T.BoxGeometry(.08, 1, .08), mat(0x6b5a44)); mk('gutter_post_b', new T.BoxGeometry(.08, 1, .08), mat(0x6b5a44));
  mk('inlet', new T.CylinderGeometry(.13, .1, .26, 8), mat(0x6e7a80)); mk('spout', new T.BoxGeometry(.4, .12, .12), mat(0x6e7a80));
  mk('gauge_tube', new T.BoxGeometry(.1, 1, .1), mat(0xdfe6e8, { transparent: true, opacity: .55 })); mk('gauge_fill', new T.BoxGeometry(.06, 1, .06), mat(0x3d8fd6, { emissive: new T.Color(0x0a2a4a).convertSRGBToLinear() }));
  mk('stream', new T.BoxGeometry(.07, 1, .07), new T.MeshBasicMaterial({ color: new T.Color(0x7fc4f0).convertSRGBToLinear(), transparent: true, opacity: .75 }));
  g.visible = false; return g;
}
function waterGeom() {
  if (S.wg) return S.wg; const sp = X.A().spots(), p = sp && sp.build && sp.build[BUILD], hut = sp && sp.hut; if (!p || !hut) return null; const dl = hypot(hut.x - p.x, hut.z - p.z) || 1, d = [(hut.x - p.x) / dl, (hut.z - p.z) / dl], yard = X.layout().post, ya = hypot(yard.x - p.x, yard.z - p.z) || 1, ro = [(yard.x - p.x) / ya, (yard.z - p.z) / ya];
  S.wg = { p, d, ro, h: 2.2, hut, dl }; return S.wg;
}
function layWater() {
  const g = S.waterMesh; if (!g) return; const s = X.A().S(), done = s.build === BUILD; g.visible = false; if (!done) return; const k = waterGeom(); if (!k) return; g.visible = true;
  const gH = gy(k.p.x, k.p.z), lidTop = gH + k.h + .12, I = { x: k.p.x + k.d[0] * 1.0, z: k.p.z + k.d[1] * 1.0 }, S0 = { x: k.hut.x - k.d[0] * 2.6, z: k.hut.z - k.d[1] * 2.6 }, yI = lidTop + .3, yS = gy(S0.x, S0.z) + 2.7, L = hypot(S0.x - I.x, S0.z - I.z), get = n => g.getObjectByName(n);
  const gut = get('gutter'); gut.scale.set(L, 1, 1); gut.position.set((S0.x + I.x) / 2, (yS + yI) / 2, (S0.z + I.z) / 2); gut.rotation.set(0, Math.atan2(-(I.z - S0.z), I.x - S0.x), Math.atan2(yI - yS, L), 'YZX');
  const post = (n, x, z, yTop) => { const q = get(n), g0 = gy(x, z), h = Math.max(.1, yTop - g0 - .05); q.scale.y = h; q.position.set(x, g0 + h / 2, z); }; post('gutter_post_a', S0.x, S0.z, yS); post('gutter_post_b', (S0.x + I.x) / 2, (S0.z + I.z) / 2, (yS + yI) / 2);
  get('inlet').position.set(I.x, lidTop + .13, I.z);
  const sx = k.p.x - k.d[0] * 1.45, sz = k.p.z - k.d[1] * 1.45, sy = gH + k.h * .9, sp = get('spout'); sp.position.set(sx, sy, sz); sp.rotation.y = Math.atan2(k.d[1], -k.d[0]);
  const str = get('stream'), gs = gy(sx - k.d[0] * .2, sz - k.d[1] * .2), on = S.t - (S.overflowT === undefined ? -9 : S.overflowT) < 1.5, hs = Math.max(.05, sy - gs); str.visible = on; str.scale.y = hs; str.position.set(sx - k.d[0] * .3, gs + hs / 2, sz - k.d[1] * .3);
  const gx = k.p.x + k.ro[0] * 1.45, gz = k.p.z + k.ro[1] * 1.45, g0 = gy(gx, gz), tube = get('gauge_tube'), fill = get('gauge_fill'), fr = waterFill(S.sh.water), fh = Math.max(.002, 1.9 * fr); tube.scale.y = 2; tube.position.set(gx, g0 + 1, gz); fill.scale.y = fh; fill.position.set(gx, g0 + .05 + fh / 2, gz);
}
function waterTick(dt) {
  const s = X.A().S(), done = s.build === BUILD, w0 = S.sh.water; if (w0.catching !== done) S.sh.water = Object.assign({}, w0, { catching: done });
  const w1 = waterRain(S.sh.water, X.A().weatherState ? X.A().weatherState() : 'fair', dt); if (w1.overflowMl > S.sh.water.overflowMl) S.overflowT = S.t; S.sh.water = w1;
  if (DEVMODE || done) SOFT(waterPill, 'pill');
}
function waterPill() {
  const done = X.A().S().build === BUILD; if (!done) { if (S.pill) S.pill.style.display = 'none'; return; }
  if (!S.pill) { const d = document.createElement('div'); d.id = 'custody-water'; d.className = 'gd-pill'; d.style.cssText = 'position:fixed;left:10px;bottom:250px;z-index:6;font-size:14px;pointer-events:none'; document.body.appendChild(d); S.pill = d; }
  const w = S.sh.water, tx = 'Cistern: ' + Math.round(w.ml / 1000).toLocaleString('en-GB') + ' of ' + Math.round(w.capMl / 1000).toLocaleString('en-GB') + ' litres' + (w.overflowMl ? ' (overflow ' + Math.round(w.overflowMl / 1000) + ')' : ''); S.pill.style.display = 'block'; if (S.pill.textContent !== tx) S.pill.textContent = tx;
}

function attach(x) {
  X = x; A = X.A(); T = X.T(); S.sh = S.sh || newShadow(); S.mesh = buildPlank(); S.rackMesh = buildRack(); S.bracket = buildBracket(); S.waterMesh = buildWaterMeshes(); const V = X.V(); V.group.add(S.mesh); V.group.add(S.rackMesh); V.group.add(S.bracket); V.group.add(S.waterMesh); S.ph2 = { tick: dt => { layBracket(); jobTick(dt); if (LOW()) LOW().tick(dt); waterTick(dt); layWater(); }, draw: pl => { const q = S.sh.pose && S.sh.pose.site; if ((pl.indexOf('site:') === 0 || pl.indexOf('installed:') === 0) && q && (S.mesh.parent !== X.V().group || !S.mesh.visible)) setWorld(q.x, q.y, q.z, q.yaw); } }; S.ready = true; return true;
}
const page = { on: true, attach, tick, owns, floatPose, tryLoad, onUnload, aboardUnits, targets, activate, holdStart, info, marker, reserved, heldInBay, save, restore, takesOver: (b, k) => b.id === BUILD && k === 'planks', gate, devDraw };
root.LI_CUSTODY.page = page;
root.LI_CUSTODY.int = { S, PLANK, PAD, TOL, W, CORE, num, hypot, clampN, wrapA, gy: (x, z) => gy(x, z), X: () => X, T: () => T, plankGeom, simRobot, nodeOf, rackSpot, socketPose, setTab: (c, t) => { TAB_C = c; TAB_T = t; }, bdPage, dockSpot, mountOn, dismountToWorld, setWorld, extOf, where, uOf }; /* custody_arm.js reads the bridge through this (flag-gated: it only exists on a custody page) */
/* the testing handle: the page test and the pictures read the ledger with it (read only) */
root.__custody = { camera: () => X.C().camera, ground: (x, z) => gy(x, z), fillWater: L => { const ml = Math.round(L * 1000); S.sh.water = { ml, capMl: WATER.CAP_ML, rainedMl: ml, overflowMl: 0, drawnMl: 0, catching: S.sh.water.catching }; return S.sh.water; }, drawWater: (use, L) => { S.sh.water = waterDraw(S.sh.water, use, L); return S.sh.water; }, waterMeshes: () => { const g = S.waterMesh; return g && { visible: g.visible, parts: g.children.map(c => ({ n: c.name, v: c.visible, s: c.scale.toArray(), p: c.position.toArray() })) }; }, routeDbg: i => { const r = simRobot(i), rk = rackSpot(), tb = tabOf(rk.x, rk.z, rk.yaw), pick = stanceFor(tb.x, tb.z, rk.yaw), ex = X.A().spots().S.ex, out = []; const d = hypot(pick.x - r.x, pick.z - r.z), n = Math.max(2, Math.ceil(d / .75)); for (let k = 2; k <= n; k++) { const t = k / n, x = r.x + (pick.x - r.x) * t, z = r.z + (pick.z - r.z) * t; for (const o of ex) if (hypot(o.x - x, o.z - z) < o.r + .45) out.push({ x: +x.toFixed(1), z: +z.toFixed(1), o }); } return { r: [r.x, r.z], pick, n, out: out.slice(0, 8) }; }, stanceDbg: () => { const sp = X.A().spots(), p = sp.build[BUILD], site = X.siteOf(BUILD), L = X.layout(), yaw = site.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), out = []; for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, ro = [Math.cos(a) * cy + Math.sin(a) * sy, -Math.cos(a) * sy + Math.sin(a) * cy], u = [-ro[0], -ro[1]], psi = Math.atan2(-u[1], u[0]), cx = p.x + ro[0] * .95, cz = p.z + ro[1] * .95, tb = tabOf(cx, cz, psi), s2 = stanceFor(tb.x, tb.z, psi); out.push({ i, s: s2, free: freeAt(s2.x, s2.z, .9, p), slope: X.A().slope(s2.x, s2.z), H: X.A().H(s2.x, s2.z), stores: L.stores.every(o => hypot(o.x - s2.x, o.z - s2.z) > 1.4) }); } return out; }, dbg: () => { const b = X.ph().b; return { want: wantJob(), cand: candidateRobot(), free: X.freeRobots(true), robots: X.simR().robots.map(r => [r.kind, r.state, +r.charge.toFixed(2), !!r.load]), wu: b && X.wantUnit(b, X.planFor(b.id)), noJobUntil: S.noJobUntil, t: S.t, hasJob: hasJob(), ready: S.ready }; }, job: () => S.job && { id: S.job.id, phase: S.job.phase, stuck: S.job.stuck, m: S.job.m, notes: S.job.notes.slice(), i: S.job.i }, sock: () => socketPose(), rig: i => { const n = nodeOf(i), r = rigOf(n); return r && { pad: r.pad.toArray(), gap: r.gap, fwd: r.fwd.toArray(), side: r.side.toArray() }; }, plankGeom: () => { const g = plankGeom(); return { tab: g.tabW.toArray(), c: g.c.toArray(), bottom: g.bottom }; }, ledger: () => S.sh && S.sh.ledger, state: () => S.sh && { place: where(), pose: S.sh.pose, probs: S.probs.slice(), refusal: S.refusal, errs: S.errs.slice(), carry: !!S.carry, glide: !!S.glide, note: S.restoreNote || [], water: Object.assign({}, S.sh.water), counters: counters() },
  log: () => S.sh ? S.sh.ledger.log() : [], audit: auditNow, mesh: () => S.mesh, rackSpot, pack: () => save(), core: CORE, startCarryUp, plankPos: () => { const v = new T.Vector3(); S.mesh.getWorldPosition(v); return { x: v.x, y: v.y, z: v.z, visible: S.mesh.visible, parent: S.mesh.parent && S.mesh.parent.name }; }, dockSpot: id => dockSpot({ id }) };
})(typeof window !== 'undefined' ? window : globalThis);
