/* THE FIRST REAL ROAD, page layer (The Gift, ?game=gift&level=1&road=1). Owner, 6 December 09:50 (GIFT_MASTER_PLAN.md, "the first real road").
   Loaded only with &road=1 (one loader line in islands_look.html). Without the flag this file is never fetched and the game is as it was.
   The rules are the pure model road/lay_model.js (tested in node: road/tests/test_lay.js). The parts, the scoop boom and the counted stones are road.js's own (LI_ROAD.kit): nothing is copied.
     1  SUGGEST   a short line from the camp to the jetty, planned on the path ledger's terrain rule, shown as wooden stakes with a string. A patch of beach stone lies beside the jetty end:
                  every stone drawn is a third of a kilogram of the model's count.
     2  APPROVE   each stake has a round handle a finger can drag (pointer events). A stake only goes where the model allows; a refusal is said in plain words and the stake stays.
                  "Approve the line" starts the work. "Look" turns the camera to the work.
     3  TEAM      the model chooses the team with the parts model's fit rule (three robots: crab loads, collector carries and spreads, roller rolls; two: the roller loads as well).
                  The robots are the camp's own. A robot the crew is using finishes what it holds and is given over (crew.js asks LI_ROADLAY.wants(i)); it is then lent the way physical.js
                  lends a robot (sim state 'task'), and this page seats it where the model says.
     4  ROAD      the strip is one mesh that follows the ground: a low crown of stone with soft, ragged edges; loose stone is pale and rough, a length the drum has passed once is
                  darker, a rolled length is dark, flat and a little wider. The stones lie on it and are pressed flat when their length is rolled.
     DEVICE       the page may drop its picture quality a few seconds in: a new scene, new robot nodes, and on the low tier no crab. Everything here hangs under road.js's world group, which is
                  moved to the new scene; the parts are drawn again on the new nodes; a robot that is gone is told to the model (lose), which hands the scoop to the roller.
   HONEST: fitting the parts and setting the stakes are not acted (they are there from one moment to the next). The boom is road.js's demo boom: a posed arm, not a solved reach checked against
           the bodies. A stone passes from hopper to spreader unseen. The robots do not avoid each other on the way to the road (the plan of the work keeps them apart once there).
           At the end the parts stay on the robots and the stakes stay in the ground. Nothing here is saved with the game. Rain, night and battery do not stop this work yet. */
(function (root) {
'use strict';
root.LI_ROADLAY = root.LI_ROADLAY || {};
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('road') !== '1') return;
const LM = root.LI_LAY_MODEL, RM = root.LI_ROAD_MODEL; if (!LM || !RM) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const KIT = () => root.LI_ROAD && root.LI_ROAD.kit;
const STAKE_OFF = .62, CPK = 3, SEC = .2, MAXSEC = Math.ceil(LM.C.MAX_LEN / SEC) + 4, NV = 7;
let L = null, T = null, K = null;
const S = { ready: false, failed: null, errs: [], t: 0, logSeen: 0, dropsSeen: 0, packSeen: {}, passSeen: 0, cam3: null, sim: null, grp: null, stakeMesh: null, handles: [], drag: null, refuse: null, refuseT: 0, ui: null, strip: null, stripDirty: true,
  gone: {}, prev: {}, released: false, lost: [], rebuilds: 0, lastNodes: {}, approveErr: null, looks: 0, focusN: 0, tierEvents: [], moved: 0, refusals: 0 };
const ERR = (tag, e) => { if (S.errs.length < 30) S.errs.push(tag + ' ' + (e && e.message || e)); };
const gift = () => root.__gift, li = () => root.__li;

/* ---------------------------------------------------------------- set-up: the two ends, the ground, the model, the patch ---------------------------------------------------------------- */
function setup(sim) {
  K = KIT(); T = K.T(); const G0 = li(), site = G0.repair && G0.repair.site && G0.repair.site(); if (!site) { S.failed = 'the jetty is not in this world'; return; }
  let F = null; try { F = G0.world && G0.world.camp && G0.world.camp(); } catch (e) { F = null; } if (!F) F = { x: sim.pl.yard.x, z: sim.pl.yard.z };
  const J = { x: site.ox, z: site.oz }, yard = sim.pl.yard, mid = { x: (yard.x + J.x) / 2, z: (yard.z + J.z) / 2 }, items = (() => { try { return G0.world.items(); } catch (e) { return null; } })(), obs = [];
  if (items) { for (const t of items.trees || []) obs.push([t[0], t[1], 1.5]); for (const t of items.shrubs || []) obs.push([t[0], t[1], .7]); for (const t of items.houses || []) obs.push([t[0], t[1], 6]); for (const t of items.tents || []) obs.push([t[0], t[1], 3.2]); for (const t of items.rocks || []) obs.push([t[0], t[1], 1.6]); }
  const blocked = (x, z) => { for (const o of obs) if (hyp(o[0] - x, o[1] - z) < o[2]) return true; return false; };
  const G = LM.makeGround({ x0: mid.x - 24, z0: mid.z - 24, w: 16, h: 16, H: (x, z) => G0.H(x, z), blocked });
  const dl = hyp(F.x - J.x, F.z - J.z) || 1, dx = (F.x - J.x) / dl, dz = (F.z - J.z) / dl; let to = null, from = null;
  /* the jetty end: the first point up the shore from the jetty that is dry, can be driven, and has a camp end and a dry beach for the stone to go with it (tried on a spare parts world first) */
  let why = 'no dry ground at the jetty end';
  for (let d = 3; d <= 13 && !to; d += .5) { const p = { x: J.x + dx * d, z: J.z + dz * d }; if (!(G0.H(p.x, p.z) >= .5 && LM.drivable(G, p.x, p.z).ok)) continue;
    const far = hyp(F.x - p.x, F.z - p.z); let f = null; for (let len = Math.min(16.5, far - 5); len >= LM.C.MIN_LEN + 1 && !f; len -= .5) { const q = { x: p.x + dx * len, z: p.z + dz * len }; if (LM.drivable(G, q.x, q.z).ok && LM.suggest(G, q, p).ok) f = q; }
    if (!f) { why = 'no ground to drive between the camp and the jetty'; continue; } const trial = LM.create({ ground: G, from: f, to: p, W: JSON.parse(JSON.stringify(K.W)) }); if (trial.phase !== 'suggested') { why = trial.why; continue; } to = p; from = f; S.endD = d; }
  if (!to) { S.failed = why; return; }
  L = LM.create({ ground: G, from, to, W: K.W }); S.G = G; S.ends = { from, to, fire: F, jetty: J };
  if (L.phase === 'refused') { S.failed = L.why; }
  S.grp = K.group('road_lay', K.world());
  if (L.site) { const n = L.origin * CPK, P = L.site.patch; K.buildChips(n); K.CH.mesh.material.color.setHex(0x8f8a82); K.DM.pile = new T.Vector3(P.x, K.H(P.x, P.z), P.z); const sl = K.pileSlots(n, P.x, P.z); K.CH.list.forEach((c, i) => { c.p.copy(sl[i]); }); K.CH.dirty = true; }
  buildStakes(); buildStrip(); buildUi(); S.ready = true; root.LI_ROADLAY.on = true;
}

/* ---------------------------------------------------------------- stakes and string ---------------------------------------------------------------- */
/* a stake stands STAKE_OFF to the left of the line it marks (the string marks one edge of the road, so the robots do not drive over the stakes) */
function stakeAt(i) { const st = L.stakes, a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], l = hyp(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, x = st[i].x + nx * STAKE_OFF, z = st[i].z + nz * STAKE_OFF; return { x, z, y: K.H(x, z), nx, nz }; }
function buildStakes() {
  if (S.stakeMesh) { S.stakeMesh.geometry.dispose(); if (S.stakeMesh.parent) S.stakeMesh.parent.remove(S.stakeMesh); S.stakeMesh = null; }
  if (!L || !L.stakes.length) return; const P = L.stakes.map((p, i) => stakeAt(i));
  S.stakeMesh = K.part('road_lay_stakes', a => {
    P.forEach((p, i) => { a.box(.1, 1.0, .1, p.x, p.y + .46, p.z, i % 2 ? 'wood' : 'wood2', 0, .5 + i, .04 * (i % 3 - 1)); a.box(.13, .16, .13, p.x, p.y + .9, p.z, 'red', 0, .5 + i, 0); a.box(.34, .2, .03, p.x + .2 * Math.cos(.5 + i), p.y + 1.08, p.z - .2 * Math.sin(.5 + i), 'yellow', 0, .5 + i, 0); });
    for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i], mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, sag = Math.max(K.H(mx, mz) + .3, (A.y + B.y) / 2 + .72 - .06); a.span([A.x, A.y + .78, A.z], [mx, sag, mz], .045, .045, 'red'); a.span([mx, sag, mz], [B.x, B.y + .78, B.z], .045, .045, 'red'); }
  }); S.stakeMesh.castShadow = true; S.grp.add(S.stakeMesh); S.stakeBuilds = (S.stakeBuilds || 0) + 1;
}

/* ---------------------------------------------------------------- the road strip: one mesh on the ground ---------------------------------------------------------------- */
const LAT = [-1, -.8, -.45, 0, .45, .8, 1], PROF = [0, .55, .92, 1, .92, .55, 0], ALPHA = [0, .9, 1, 1, 1, .9, 0];
function buildStrip() {
  const g = new T.BufferGeometry(), pos = new Float32Array(MAXSEC * NV * 3), col = new Float32Array(MAXSEC * NV * 4), idx = [];
  for (let j = 0; j < MAXSEC - 1; j++) for (let k = 0; k < NV - 1; k++) { const a = j * NV + k, b = a + NV; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(idx); g.setDrawRange(0, 0);
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.name = 'road_lay_strip'; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1; S.grp.add(m); S.strip = m; S.stripInfo = { secs: 0, loose: 0, once: 0, rolled: 0 };
}
/* how pressed the stone is at s metres: 0 loose, .5 one pass of the drum, 1 rolled */
function pressedAt(s) { for (const d of L.drops) if (s >= d.s0 - 1e-6 && s <= d.s1 + 1e-6) return L.W.ground[d.i].packed ? 1 : (d.passes || 0) >= 1 ? .5 : 0; return 0; }
const LOOSE = [0.56, 0.54, 0.50], ROLLED = [0.37, 0.36, 0.345];
function updateStrip() {
  S.stripDirty = false; const m = S.strip, g = m.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, end = L.laidTo, lin = c => Math.pow(c, 2.2), info = { secs: 0, loose: 0, once: 0, rolled: 0, lift: 0, wide: 0 };
  if (!(end > .05)) { g.setDrawRange(0, 0); S.stripInfo = info; return; }
  const n = Math.min(MAXSEC, Math.ceil(end / SEC) + 1), h3 = K.hash3;
  for (let j = 0; j < n; j++) { const s = Math.min(end, j * SEC), p = LM.ptAt(L.line, s), yaw = LM.yawAt(L.line, s), cx = Math.cos(yaw), sx = Math.sin(yaw), pr = pressedAt(Math.min(s, end - .01)), endF = Math.min(1, Math.min(s, end - s) / .25 + .25);
    const half = (.46 + .2 * pr) * (1 + .1 * (h3(j, 3, 9) - .5) * (1 - pr * .6)), crown = .075 - .04 * pr; if (pr >= 1) info.rolled++; else if (pr > 0) info.once++; else info.loose++;
    for (let k = 0; k < NV; k++) { const edge = k === 0 || k === NV - 1, lat = LAT[k] * half * (edge ? 1 + .22 * h3(j, k, 5) : 1), x = p.x + cx * lat, z = p.z - sx * lat, rough = (1 - pr) * .022 * (h3(j, k, 11) - .5) * (edge ? 0 : 1);
      const y = K.H(x, z) + (edge ? -.03 : PROF[k] * crown * endF + rough + .035), o = (j * NV + k) * 3, q = (j * NV + k) * 4, mot = (h3(j, k, 17) - .5) * (.12 - .08 * pr);
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; for (let c = 0; c < 3; c++) col[q + c] = lin(clamp(LOOSE[c] + (ROLLED[c] - LOOSE[c]) * pr + mot, 0, 1)); col[q + 3] = 1;
      if (k === 3) { info.lift += y - K.H(x, z); } if (k === NV - 1) info.wide += 2 * half; } }
  info.secs = n; info.lift /= n; info.wide /= n; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, (n - 1) * (NV - 1) * 6); g.computeVertexNormals(); S.stripInfo = info;
}

/* ---------------------------------------------------------------- the page's words and buttons ---------------------------------------------------------------- */
function buildUi() {
  const st = document.createElement('style'); st.textContent =
    '#rl-panel{position:fixed;left:10px;right:10px;bottom:74px;z-index:12;margin:0 auto;max-width:600px;padding:10px 14px 12px;border-radius:14px;background:rgba(244,238,222,.96);color:#2b2620;font:700 16px/1.3 Georgia,serif;box-shadow:0 2px 10px rgba(0,0,0,.3);touch-action:manipulation}' +
    '#rl-say{min-height:21px}#rl-say.bad{color:#9a2d16}#rl-stone{font-weight:400;font-size:14px;margin-top:4px;color:#4a4238}' +
    '#rl-row{display:flex;gap:10px;margin-top:9px}#rl-row button{flex:1;min-height:48px;border-radius:24px;border:2px solid #2b2620;font:700 17px Georgia,serif;background:#f4eede;color:#2b2620;padding:0 12px;cursor:pointer;touch-action:manipulation}' +
    '#rl-row #rl-approve{background:#2f6fe0;border-color:#1f4fa8;color:#fff;flex:1.6}#rl-row button:active{transform:scale(.97)}' +
    '.rl-stake{position:fixed;z-index:11;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #2b2620,0 2px 6px rgba(0,0,0,.4);background:rgba(217,165,32,.35);touch-action:none;cursor:grab;box-sizing:border-box}' +
    '.rl-stake::after{content:"";position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#b5442e;box-shadow:0 0 0 2px #fff}.rl-stake.drag{background:rgba(47,111,224,.45);cursor:grabbing}.rl-stake.bad{background:rgba(181,68,46,.6)}';
  document.documentElement.appendChild(st);
  const p = document.createElement('div'); p.id = 'rl-panel'; p.innerHTML = '<div id="rl-say"></div><div id="rl-stone"></div><div id="rl-row"><button id="rl-approve" type="button">Approve the line</button><button id="rl-look" type="button">Look</button></div>'; document.body.appendChild(p);
  S.ui = { p, say: p.querySelector('#rl-say'), stone: p.querySelector('#rl-stone'), ok: p.querySelector('#rl-approve'), look: p.querySelector('#rl-look'), text: '', stoneText: '' };
  const stop = e => { e.stopPropagation(); }; for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click']) p.addEventListener(ev, stop);
  S.ui.ok.addEventListener('click', () => approve()); S.ui.look.addEventListener('click', () => look());
  syncHandles();
}
function syncHandles() {
  const want = L && L.phase === 'suggested' ? L.stakes.length : 0;
  while (S.handles.length > want) { const h = S.handles.pop(); if (h.parentNode) h.parentNode.removeChild(h); }
  while (S.handles.length < want) { const i = S.handles.length, h = document.createElement('div'); h.className = 'rl-stake'; h.dataset.i = i; h.setAttribute('aria-label', 'Stake ' + (i + 1) + ': drag to move the line'); document.body.appendChild(h); S.handles.push(h);
    h.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { h.setPointerCapture(e.pointerId); } catch (x) { /* an old browser */ } const q = stakeAt(i), sp = project(q.x, q.y + .1, q.z); S.drag = { i, id: e.pointerId, ox: sp ? sp.x - e.clientX : 0, oy: sp ? sp.y - e.clientY : 0 }; h.classList.add('drag'); });
    h.addEventListener('pointermove', e => { if (!S.drag || S.drag.i !== i || S.drag.id !== e.pointerId) return; e.preventDefault(); e.stopPropagation(); dragTo(i, e.clientX + S.drag.ox, e.clientY + S.drag.oy, h); });
    const end = e => { if (!S.drag || S.drag.i !== i) return; e.stopPropagation(); S.drag = null; h.classList.remove('drag'); h.classList.remove('bad'); try { h.releasePointerCapture(e.pointerId); } catch (x) { /* released */ } };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); for (const ev of ['mousedown', 'touchstart', 'click']) h.addEventListener(ev, e => { e.stopPropagation(); if (ev !== 'click') e.preventDefault(); }, { passive: false }); }
}
function project(x, y, z) { const c = S.cam3; if (!c) return null; const v = new T.Vector3(x, y, z).project(c); if (v.z > 1 || v.z < -1) return null; return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }
/* the ground under a point of the screen: a ray from the camera, marched down to the terrain */
function groundUnder(px, py) {
  const c = S.cam3; if (!c) return null; const o = new T.Vector3().setFromMatrixPosition(c.matrixWorld), d = new T.Vector3(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1, .5).unproject(c).sub(o).normalize();
  let t0 = 0, t1 = -1; for (let t = .5; t < 600; t += .5) { if (o.y + d.y * t <= K.H(o.x + d.x * t, o.z + d.z * t)) { t1 = t; break; } t0 = t; } if (t1 < 0) return null;
  for (let k = 0; k < 14; k++) { const t = (t0 + t1) / 2; if (o.y + d.y * t <= K.H(o.x + d.x * t, o.z + d.z * t)) t1 = t; else t0 = t; } return { x: o.x + d.x * t1, z: o.z + d.z * t1 };
}
function dragTo(i, px, py, h) {
  const g = groundUnder(px, py); if (!g) return; const q = stakeAt(i), r = LM.moveStake(L, i, g.x - q.nx * STAKE_OFF, g.z - q.nz * STAKE_OFF);
  if (r.ok) { S.moved++; S.refuse = null; h.classList.remove('bad'); buildStakes(); } else { S.refusals++; S.refuse = 'The stake stays: ' + r.text + '.'; S.refuseT = 3; S.refuseWhy = r.why; h.classList.add('bad'); }
}
function approve() {
  if (!L || L.phase !== 'suggested') return LM ? { ok: false, why: 'not_now', text: 'there is no line to approve' } : null; const sim = S.sim; if (!sim) return null;
  const seen = {}, robots = []; sim.robots.forEach(r => { if (seen[r.kind] || !RM.kindOf(r.kind) || !K.RB[r.kind]) return; seen[r.kind] = 1; robots.push({ id: r.kind, kind: r.kind, able: !r.fault && !r.off, x: r.x, z: r.z, yaw: r.yaw }); });
  const g = {}; for (const k in K.RB) { const kk = K.RB[k].k || 2; if (k === 'roller') g.roller = { drum: .3 * kk, half: LM.C.GEOM.roller.half }; if (k === 'family') g.family = { rear: .6 * kk + .36, hop: .6 * kk, half: LM.C.GEOM.family.half }; } Object.assign(L.geom, g);
  const r = LM.approve(L, robots); S.approveRes = r;
  if (!r.ok) { S.refuse = 'Not yet: ' + r.text + '.'; S.refuseT = 6; return r; }
  K.sync(); ensureBoom(); syncHandles(); S.ui.ok.style.display = 'none'; S.stripDirty = true; if (Q0.get('roadcam') !== '0') look(true); return r;   /* (the tap on Approve is the player's: the camera goes to the work) */
}
/* turn the game's own camera to the work (or, before the work, to the whole line) */
function look(auto) {
  const g = gift(); if (!g || !g.focus || !L || !L.line) return false; let x, z, d;
  const mid = LM.ptAt(L.line, L.line.len / 2), whole = () => { x = mid.x; z = mid.z; d = clamp(L.line.len * 2.3, 30, 56); };
  if (L.phase !== 'working') whole(); else { const c = L.bots[L.team.carrier], r = L.bots[L.team.roller], here = Object.keys(L.bots).filter(id => L.bots[id].here);
    if (!here.length) whole(); else if (c && c.here && ['lay', 'down', 'turn', 'up', 'to_line'].indexOf(c.st) >= 0) { const sd = r && r.here && r.sc !== undefined ? r : c; x = (c.x + sd.x) / 2; z = (c.z + sd.z) / 2; d = clamp(hyp(c.x - sd.x, c.z - sd.z) * 1.6 + 17, 20, 40); }
    else if (c && c.here && (c.st === 'bay' || c.st === 'go_bay2')) { x = (L.site.patch.x + L.site.hop.x + mid.x * .5) / 2.5; z = (L.site.patch.z + L.site.hop.z + mid.z * .5) / 2.5; d = 30; } else whole(); }
  const A = L.line.st[0], B = L.line.st[L.line.st.length - 1], th = Math.atan2(A.x - B.x, A.z - B.z); x += Math.sin(th) * d * .06; z += Math.cos(th) * d * .06;   /* (the panel covers the foot of the screen: the work sits above it) */
  try { if (g.own) g.own('road look'); g.focus(x, z, d, th, .86); } catch (e) { ERR('focus', e); return false; } if (!auto) S.looks++; S.focusN++; S.lastLook = { x, z, d }; return true;
}

/* ---------------------------------------------------------------- the boom and the stones (road.js's own, through the kit) ---------------------------------------------------------------- */
function ensureBoom() {
  const D = K.DM, kind = L.team ? L.team.kinds.loader : null, host = kind && K.RB[kind]; if (!host || !host.node) return false;
  if (!D.boom) K.buildBoom(); if (D.host !== host) { D.host = host; D.f = 1; D.fT = 1; D.curl = 0; D.curlT = 0; D.hand.copy(K.lw(host.node, 0, .4, -.6)); D.handT.copy(D.hand); S.boomHost = kind; } return true;
}
function boomTick() {
  const D = K.DM; if (!D.boom || !D.host || !D.host.node || !L.team) return; const b = L.bots[L.team.loader], host = D.host, ph = L.scoop.ph, BK = K.BK, P = D.pile;
  const m = K.lw(host.node, BK.MOUNT[0], BK.MOUNT[1], BK.MOUNT[2]), dir = p => { const dx = p.x - m.x, dz = p.z - m.z, l = hyp(dx, dz) || 1; return [dx / l, dz / l]; };
  if (!b || b.st !== 'stand' || (ph === 'idle' && LM.toDig(L) <= 0)) { D.fT = 1; D.curlT = 0; K.handAt(K.lw(host.node, 0, .5, -.5)); return; }
  let top = -1e9; for (const c of K.CH.list) if (c.st === 'pile' && c.p.y > top) top = c.p.y; const dP = dir(P), gy = K.H(P.x, P.z), digAt = k => new T.Vector3(P.x + dP[0] * k, Math.max(gy + .37, top + .06), P.z + dP[1] * k);
  const hu = K.U.find(u => u.unit === L.team.hopperOn && u.part === 'hopper'), hopAt = () => { const c = hu ? K.lw(hu.grp, 0, K.HOP.top, 0) : new T.Vector3(L.site.hop.x, K.H(L.site.hop.x, L.site.hop.z) + 1.6, L.site.hop.z), d = dir(c); return new T.Vector3(c.x + d[0] * .2, c.y + .5, c.z + d[1] * .2); };
  D.fT = 0;
  if (ph === 'reach' || ph === 'idle') { D.curlT = 1.0; const p = digAt(-.12); if (L.scoop.t < LM.C.T.reach * .6 || ph === 'idle') p.y += .32; K.handAt(p); }
  else if (ph === 'dig') { D.curlT = 1.0; K.handAt(digAt(.26)); }
  else if (ph === 'lift' || ph === 'hold') { D.curlT = -.12; const p = digAt(.26); p.y = Math.max(p.y + .5, hopAt().y - .15); K.handAt(p); }
  else if (ph === 'swing') { D.curlT = -.12; K.handAt(hopAt()); }
  else if (ph === 'tip') { D.curlT = 2.2; K.handAt(hopAt()); }
}
const chipsIn = st => K.CH.list.filter(c => c.st === st);
function events() {
  const CH = K.CH, D = K.DM;
  for (; S.logSeen < L.log.length; S.logSeen++) { const q = L.log[S.logSeen];
    if (q.type === 'dig') { let bc = new T.Vector3(D.pile.x, D.pile.y + .2, D.pile.z); if (D.bucket) { D.bucket.updateMatrixWorld(true); bc = D.bucket.localToWorld(new T.Vector3(0, -.24, .03)); }
      const sc = c => hyp(c.p.x - bc.x, c.p.z - bc.z) - c.p.y * 1.2, take = chipsIn('pile').sort((a, b) => sc(a) - sc(b)).slice(0, q.kg * CPK); take.forEach((c, i) => { c.st = 'held'; c.hx = ((i % 5) - 2) * .075; c.hz = -.06 + (Math.floor(i / 5) % 3) * .085; c.hy = -.31 + Math.floor(i / 15) * .055; c.pt = null; }); K.relayPile(false); }
    else if (q.type === 'tip') { const h = K.U.find(u => u.unit === L.team.hopperOn && u.part === 'hopper'), n0 = CH.list.filter(c => c.st === 'hopper' || c.st === 'fall').length; let k = 0;
      for (const c of CH.list) if (c.st === 'held') { if (h) { c.st = 'fall'; c.host = h; c.sl = K.hopperSlot(n0 + k); c.hslot = n0 + k; c.vy = 0; } else { c.st = 'gone'; c.hslot = n0 + k; } k++; } }
    else if (q.type === 'spill') { for (const c of CH.list) if (c.st === 'held') { c.st = 'drop'; c.drop = -2; c.host = null; c.p.x += (K.hash3(c.i, 1, 3) - .5) * .5; c.p.z += (K.hash3(c.i, 3, 1) - .5) * .5; c.gy = K.H(c.p.x, c.p.z) + .03 + c.sc[1] * .3; c.vy = 0; } }
  }
  for (; S.dropsSeen < L.drops.length; S.dropsSeen++) { const d = L.drops[S.dropsSeen], inHop = CH.list.filter(c => c.st === 'hopper' || c.st === 'fall' || c.st === 'gone').sort((a, b) => b.hslot - a.hslot).slice(0, d.kg * CPK);
    inHop.forEach(c => { const s = d.s0 + (d.s1 - d.s0) * K.hash3(c.i, d.i, 9), p = LM.ptAt(L.line, s), yaw = LM.yawAt(L.line, s), lat = (K.hash3(c.i, d.i, 5) - .5) * (K.STRIP_W - .06); c.st = 'drop'; c.drop = d.i; c.host = null; c.p.set(p.x + Math.cos(yaw) * lat, K.H(p.x, p.z) + .32, p.z - Math.sin(yaw) * lat); c.gy = K.H(c.p.x, c.p.z) + .05 + c.sc[1] * .3; c.vy = 0; });
    S.stripDirty = true; }
  let passes = 0; for (const d of L.drops) { passes += d.passes || 0; if (d.packedAt !== undefined && !S.packSeen[d.i]) { S.packSeen[d.i] = 1; for (const c of CH.list) if (c.drop === d.i && (c.st === 'loose' || c.st === 'drop')) { c.st = 'packed'; c.p.y = c.gy; } S.stripDirty = true; } }
  if (passes !== S.passSeen) { S.passSeen = passes; S.stripDirty = true; }
}

/* ---------------------------------------------------------------- the robots: lent by the camp, seated where the model says ---------------------------------------------------------------- */
const simOf = (sim, kind) => { const i = sim.robots.findIndex(r => r.kind === kind); return i < 0 ? null : { i, r: sim.robots[i] }; };
function lend(sr) { sr.tsun = false; sr.state = 'task'; sr.timer = 0; sr.since = 0; sr.tmove = false; sr.twork = false; sr.tstall = false; sr.treturn = false; sr.path = null; sr.why = null; sr.at = 'at the road'; }
function robots(sim, dt) {
  const tm = L.team, ids = Object.keys(L.bots);
  for (const id of ids) { const b = L.bots[id], q = simOf(sim, b.kind), rb = K.RB[b.kind];
    if (!q) { S.gone[id] = (S.gone[id] || 0) + dt; if (S.gone[id] > .5) lost(id); continue; } S.gone[id] = 0; if (!rb || !rb.node) continue; rb.ri = q.i; const sr = q.r;
    if (!b.here) { if (sr.state !== 'task' && !sr.load && !sr.fault && !sr.off) { lend(sr); LM.arrive(L, id, sr.x, sr.z, sr.yaw); rb.x = sr.x; rb.z = sr.z; rb.yaw = sr.yaw; S.prev[id] = { x: sr.x, z: sr.z }; } continue; }
    if (sr.state !== 'task') { lend(sr); S.relent = (S.relent || 0) + 1; } }
}
function seatAll(sim) {
  for (const id in L.bots) { const b = L.bots[id], rb = K.RB[b.kind]; if (!b.here || !rb || !rb.node || rb.gone) continue; const q = simOf(sim, b.kind); if (!q || q.r.state !== 'task') continue; rb.ri = q.i;
    const p = S.prev[id] || { x: b.x, z: b.z }, ds = (b.x - p.x) * Math.sin(b.yaw) + (b.z - p.z) * Math.cos(b.yaw); S.prev[id] = { x: b.x, z: b.z };
    rb.x = b.x; rb.z = b.z; rb.yaw = b.yaw; rb.spin = (rb.spin || 0) + ds / (b.kind === 'roller' ? K.R_DRUM : .3); K.seat(rb, sim); const sr = q.r; sr.tmove = !!b.moving; sr.twork = !!b.working; sr.tstall = false; sr.why = null; sr.at = 'at the road'; }
}
/* a robot of the team is no longer on the page (the quality dropped): the model decides what that means */
function lost(id) {
  const b = L.bots[id]; if (!b) return; const wasLoader = L.team.loader === id, r = LM.lose(L, id); S.lost.push({ id, t: +L.t.toFixed(1), res: r }); S.tierEvents.push('lost ' + id);
  if (!r.ok) { ERR('lose', r.text); return; }
  if (r.stopped) return; K.forget(b.kind); K.sync(); if (wasLoader) { ensureBoom(); S.refuse = 'The ' + RM.FRAMES[b.kind].name + ' is not here now: the roller takes the scoop' + (r.spilt ? ' (' + r.spilt + ' kg fell from the scoop)' : '') + '.'; S.refuseT = 8; S.refuseWhy = 'handover'; }
}
function release(sim) { if (S.released) return; S.released = true; for (const id in L.bots) { const q = simOf(sim, L.bots[id].kind); if (q && q.r.state === 'task') { q.r.treturn = true; q.r.tmove = false; q.r.twork = false; } } }

/* ---------------------------------------------------------------- the two hooks road.js calls ---------------------------------------------------------------- */
/* one step of at most 1/30 s (road.js cuts a long frame into such steps) */
function tick(dt, sim) {
  if (!S.ready || !L) return; S.sim = sim; S.t += dt; if (S.refuseT > 0) { S.refuseT -= dt; if (S.refuseT <= 0 && !S.drag) S.refuse = null; }
  if (L.phase === 'working') { robots(sim, dt); if (L.phase === 'working') { LM.step(L, dt); K.sync(); ensureBoom(); seatAll(sim); boomTick(); events(); } }
  else if (L.phase === 'done') { events(); if (!S.released) { seatAll(sim); if (L.t - L.doneAt >= 0 && (S.doneT = (S.doneT || 0) + dt) > 5) release(sim); } K.DM.fT = 1; K.DM.curlT = 0; if (K.DM.host && K.DM.host.node) K.handAt(K.lw(K.DM.host.node, 0, .5, -.5)); }
  else if (L.phase === 'stopped') { events(); }
}
/* once a drawn frame: the words, the handles, the strip */
/* the road preview starts with a working crew: the first-day lesson (find a spare, fit it at the post) is not put in the road's way. The game's own fitting is used, and the spares count is left as it was.
   Skipped with &roadcrew=asfound (the tests that prove a broken robot is refused use that). */
const AS_FOUND = /[?&]roadcrew=asfound(&|$)/.test(root.location ? root.location.search : '');
function mendCrew(sim) {
  if (AS_FOUND || !sim || !sim.robots || !root.__giftUi || !root.__gift || !root.__gift.startFit) return;
  if (!S.hintOff && root.document) { S.hintOff = true; const st = root.document.createElement('style'); st.textContent = '#gd-hint{display:none!important}'; root.document.head.appendChild(st); }   /* the first-day hint ("Open the spares crate") would send the player hunting for a part the road does not need */
  /* direct and repeatable: whatever the saved game or the quality setting says, any robot marked faulty (in the day's state or on the page) is set working. No part is used and none is asked for. */
  try { const st = root.__giftUi.state(); if (!st) return; const n = Math.max((st.fault || []).length, sim.robots.length); let did = false;
    for (let i = 0; i < n; i++) { const q = sim.robots[i], bad = (st.fault && st.fault[i]) || (q && (q.fault || q.off)) || (q && !(st.robots || [])[i]); if (!bad) continue; did = true;   /* faulty, or never started (held in its bay), or switched off: all count */
      if (st.fault) st.fault[i] = null; st.robots = st.robots || []; while (st.robots.length <= i) st.robots.push(false); st.robots[i] = true;
      st.jobs = st.jobs || []; while (st.jobs.length <= i) st.jobs.push(null); if (!st.jobs[i]) st.jobs[i] = 'rope';
      st.fixed = st.fixed || []; st.fixed[i] = { what: 'Ready for the preview', why: 'Developer preview: the crew starts working.', used: 'no part' };
      if (q) { q.fault = null; q.off = false; if (!(q.charge > .5)) q.charge = .95; if (q.state !== 'bay' && q.timer === undefined) q.timer = .4; } }
    if (did && root.__giftUi.closeCard) { try { root.__giftUi.closeCard(); } catch (e) {} }
  } catch (e) { ERR('mend', e); }
}
function frame(dt, cam3, sim) {
  try {
    S.cam3 = cam3 || S.cam3; S.sim = sim; if (S.failed && !S.ready) return; if (!S.ready) { const k = KIT(); if (!k || !root.__road || !root.__road.ready() || !k.RB.roller || !k.RB.family || !gift() || !li() || !li().ready) return; try { setup(sim); } catch (e) { S.failed = 'set-up: ' + e.message; ERR('setup', e); } if (!S.ready) return; }
    if (S.grp && S.grp.parent !== K.world()) K.world().add(S.grp);
    mendCrew(sim);
    for (const k in K.RB) { const n = K.RB[k].node; if (S.lastNodes[k] && S.lastNodes[k] !== n) { S.rebuilds++; S.tierEvents.push('new node ' + k); } S.lastNodes[k] = n; }
    if (S.stripDirty) updateStrip();
    const ui = S.ui, card = (() => { try { return !!gift().card(); } catch (e) { return false; } })(); ui.p.style.display = card ? 'none' : '';
    const say = S.failed ? 'No road yet: ' + S.failed + '.' : S.refuse || LM.say(L); if (say !== ui.text) { ui.text = say; ui.say.textContent = say; ui.say.className = S.refuse ? 'bad' : ''; }
    const stn = L.site ? LM.stoneLine(L) : ''; if (stn !== ui.stoneText) { ui.stoneText = stn; ui.stone.textContent = stn; }
    ui.ok.style.display = L.phase === 'suggested' ? '' : 'none'; ui.look.textContent = L.phase === 'working' ? 'Look at the work' : 'Look at the road';
    if (S.handles.length !== (L.phase === 'suggested' ? L.stakes.length : 0)) syncHandles();
    S.handles.forEach((h, i) => { const q = stakeAt(i), p = card ? null : project(q.x, q.y + .1, q.z); if (!p || p.x < -40 || p.y < -40 || p.x > innerWidth + 40 || p.y > innerHeight + 40) { h.style.display = 'none'; return; } h.style.display = ''; h.style.left = p.x.toFixed(1) + 'px'; h.style.top = p.y.toFixed(1) + 'px'; });
  } catch (e) { ERR('frame', e); }
}
root.LI_ROADLAY.tick = tick; root.LI_ROADLAY.frame = frame;
/* crew.js asks: does the approved road team want camp robot i? (a wanted robot is called away from the clearing crew, and not taken back while the road is being laid) */
root.LI_ROADLAY.wants = i => { try { if (!L || L.phase !== 'working' || !S.sim) return false; const r = S.sim.robots[i]; return !!(r && L.bots[r.kind]); } catch (e) { return false; } };

/* ---------------------------------------------------------------- for the page test and the captures ---------------------------------------------------------------- */
const count = () => { const o = { pile: 0, held: 0, fall: 0, hopper: 0, drop: 0, loose: 0, packed: 0, gone: 0 }; if (K) for (const c of K.CH.list) o[c.st] = (o[c.st] || 0) + 1; return o; };
root.__roadlay = {
  ready: () => S.ready, failed: () => S.failed, errs: () => S.errs.slice().concat(root.__road ? root.__road.errs() : []), LM, model: () => L, phase: () => L && L.phase, say: () => S.ui && S.ui.text, stoneLine: () => S.ui && S.ui.stoneText,
  stone: () => L && LM.stone(L), audit: () => L && LM.audit(L), progress: () => L && LM.progress(L), team: () => L && L.team && JSON.parse(JSON.stringify(L.team)), ends: () => S.ends, site: () => L && L.site,
  stakes: () => L ? L.stakes.map((p, i) => { const q = stakeAt(i), s = project(q.x, q.y + .1, q.z), h = S.handles[i], r = h && h.style.display !== 'none' ? h.getBoundingClientRect() : null; return { x: p.x, z: p.z, sx: s && s.x, sy: s && s.y, handle: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height } : null, drive: LM.drivable(L.G, p.x, p.z).ok, wx: q.x, wy: q.y, wz: q.z }; }) : [],
  drivable: (x, z) => LM.drivable(L.G, x, z), groundUnder: (px, py) => groundUnder(px, py), project: (x, y, z) => project(x, y, z), approve: () => approve(), look: () => look(), moved: () => S.moved, refusals: () => S.refusals, refuseWhy: () => S.refuseWhy,
  chips: () => count(), perKg: CPK, strip: () => !S.strip ? null : Object.assign({ inScene: (() => { for (let p = S.strip; p; p = p.parent) if (p === K.scene()) return true; return false; })(), tris: S.strip.geometry.drawRange.count / 3 }, S.stripInfo),
  stakeMesh: () => S.stakeMesh ? { tris: S.stakeMesh.geometry.attributes.position.count / 3, builds: S.stakeBuilds, inScene: (() => { for (let p = S.stakeMesh; p; p = p.parent) if (p === K.scene()) return true; return false; })() } : null,
  bots: () => { const o = {}; if (!L) return o; for (const id in L.bots) { const b = L.bots[id], rb = K.RB[b.kind], q = S.sim && simOf(S.sim, b.kind); o[id] = { st: b.st, here: b.here, x: b.x, z: b.z, yaw: b.yaw, moving: b.moving, working: b.working, why: b.why, node: rb && rb.node ? { x: rb.B.x, z: rb.B.z, y: rb.B.y, inScene: (() => { for (let p = rb.node; p; p = p.parent) if (p === K.scene()) return true; return false; })() } : null, sim: q ? { i: q.i, state: q.r.state, x: q.r.x, z: q.r.z } : null }; } return o; },
  busy: () => L ? LM.busy(L) : [], scoop: () => L && Object.assign({}, L.scoop, { host: S.boomHost, fold: K.DM.f, curl: K.DM.curl, shown: K.DM.tool ? K.DM.tool.visible : false }), lost: () => S.lost.slice(), tier: () => S.tierEvents.slice(), rebuilds: () => S.rebuilds, relent: () => S.relent || 0, released: () => S.released,
  parts: () => K.U.map(u => { let under = false, inScene = false; const rb = K.RB[(K.W.units[u.unit] || {}).kind]; for (let p = u.grp; p; p = p.parent) { if (rb && p === rb.node) under = true; if (p === K.scene()) inScene = true; } return { unit: u.unit, part: u.part, mount: u.mount, underRobot: under, inScene }; }),
  /* run the work on by n steps of dt with no drawing between (the same small steps a frame is cut into) */
  step: (dt, n) => { const sim = root.__li.campstart.rt().sim(); for (let i = 0; i < n; i++) K.tick(dt, sim); return L.phase; },
  runTo: (f, max) => { const sim = root.__li.campstart.rt().sim(); let t = 0; for (; t < (max || 600) && L.phase === 'working' && !f(L); t += 1 / 30) K.tick(1 / 30, sim); return t; },
  lookInfo: () => ({ looks: S.looks, focusN: S.focusN, last: S.lastLook })
};
})(typeof window !== 'undefined' ? window : globalThis);
