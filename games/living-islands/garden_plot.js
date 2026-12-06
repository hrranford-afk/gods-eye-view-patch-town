/* THE FIRST GARDEN PLOT, page layer (The Gift, ?game=gift&level=1&garden=1). Owner, 6 December 10:15 (GIFT_MASTER_PLAN.md: "gardening comes right after the road").
   Drawings: atlas/pack_5dec/Drawings/13-Tiller, 14-Five-steps, 14-Watering, 02-Water-trailer; GUIDE.txt sections 13 and 14.
   Loaded only with &garden=1 (one loader line in islands_look.html). Without the flag this file is never fetched and the game is as it was.
   The rules are the pure model garden/garden_model.js (tested in node: garden/tests/test_garden.js). The robot nodes, the arm and the paints are road.js's own (LI_ROAD.kit); the ground rule
   is the road's (road/lay_model.js drivable). The crew starts working and the first-day hint is hidden by dev_start.js (shared with the road preview).
     1  SUGGEST   one small plot beside the camp on open, gentle, dry ground: four corner stakes with a string round them. The camera turns to it once.
     2  ONE TAP   "Plant this plot": the collector is called off the crew, takes the water tank on its chassis socket (the model's fit rule) and does the five steps of drawing 14-Five-steps:
                  mark, till, sow, connect the hose, water. The soil is drawn where the tiller has passed and darkens with the water the model counts in it.
     3  TEND      the collector stays by the plot. "Next morning" runs the plot's clock fast to 06:00 (the model counts the same hours); the plants grow through their stages in view,
                  and each morning the robot waters what has dried. The panel shows seed by the seed and water by the tenth of a litre, from the model.
     SAVE         the model's state is kept in the browser (its own key) every few seconds from the first tap. A reload gives the same plot back: no seed is sown twice.
                  "Clear the plot" (shown when everything is grown) forgets it. &gardennew=1 starts fresh; &gardentank=N gives an N litre tank (to see an empty tank stop the flow).
     DEVICE       the page may drop its picture quality a few seconds in: a new scene and new robot nodes. Everything here hangs under road.js's world group, which is moved to the new
                  scene; the tank, the toolbox and the wing-case hinges are drawn again on the collector's new node; the model is not touched.
     WINGS        (owner, 6 December) the collector's two wing cases (the domed halves with the solar cells, shell_l and shell_r of its model) open like scissor doors: each turns on ONE hinge
                  at the front, beside the head, its rear swinging up and a little outward. Under them is the toolbox: the four garden tools lie in cradles, two under each case, hidden when
                  the cases are shut. A tool change is the model's: the arm comes over the back, the cases lift (2 s), the arm reaches down to the cradle, the tool changes hands there, the arm
                  lifts clear, the cases shut. A tool lifted by its socket tips up from lying to hanging as it rises (its far end stays in the cradle until it hangs free).
                  Only with &garden=1: the hinges, the lining of the cases, the toolbox and the tools are drawn by this file on the collector's own model, which is not changed.
   HONEST: the arm is road.js's demo arm: a posed reach; its hand is led along a path that keeps clear of the body (up, across, down) and wingInfo() measures how near the arm and the
           lifted cases come to the head, the tank, the arm and each other, but nothing stops them by itself. A tool changes hands in one moment, when the wrist is at its cradle.
           The tools are drawn at the size of the robot they live in (the page draws the collector smaller at low quality: the tools are then smaller too, on the wrist as in the box).
           The collector's own small orange arm (part of its model) stays folded in the slot between the cases during a tool change.
           Fitting the tank is not acted (it is on the robot when the robot sets off). The hose is a drawn curve between the tank's tap and the wrist, not a simulated rope.
           The drops are drawn, not counted one by one (the litres are). The string is not a physical line. A plant changes shape at a stage, and grows smoothly between.
           "Next morning" moves only the plot's clock: the sky, the crew and the rest of the camp keep their own time. The robot does not avoid other robots on its way.
           Only a tank carried on the robot is drawn; the trailer case (the crab) is in the model and its test only. */
(function (root) {
'use strict';
root.LI_GARDEN = root.LI_GARDEN || {};
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('garden') !== '1' || Q0.get('road')) return;
const M = root.LI_GARDEN_MODEL, LM = root.LI_LAY_MODEL, RM = root.LI_ROAD_MODEL; if (!M || !LM || !RM) return;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, C = M.C;
const KIT = () => root.LI_ROAD && root.LI_ROAD.kit;
const SKEY = 'li.gift.garden1.v1';
let G = null, T = null, K = null;
const S = { ready: false, failed: null, errs: [], t: 0, sim: null, cam3: null, grp: null, ui: null, soil: null, soilKey: '', stakeKey: '', rowKey: '', plants: [], seedFall: {}, logSeen: 0, tank: null, tankNode: null, rebuilds: 0, tierEvents: [], wing: null, hp: null, swaps: [], lastTool: null, wingMin: null,
  gone: 0, released: false, restT: 0, saveT: 0, saves: 0, restored: false, looks: 0, focusN: 0, autoLook: 0, refuse: null, refuseT: 0, taps: 0, sprayN: 0, lastNode: null, relent: 0 };
const ERR = (tag, e) => { if (S.errs.length < 30) S.errs.push(tag + ' ' + (e && e.message || e)); };
const gift = () => root.__gift, li = () => root.__li;
const PAINT = { leaf: 0x4f7f32, leaf2: 0x6f9c40, stalk: 0x7fa052, husk: 0xa4b45c, cob: 0xe0b536, tassel: 0xc7ae74, petalR: 0xc8412c, petalY: 0xecc433, petalW: 0xf2ecd9, petalB: 0x6583c9, eye: 0x5a3a1c, brass: 0xb08a3c, hose: 0x3f6f73, water: 0x4f86a8 };
const lin = c => Math.pow(c, 2.2);

/* ---------------------------------------------------------------- set-up: the ground, the place, the model ---------------------------------------------------------------- */
/* what stands on the ground, read from the drawn scene (road.js's demo finds room the same way): tall things are obstacles, low clutter counts against a place */
function sceneObs() {
  const tall = [], low = [], sc = K.scene(); if (!sc) return { tall, low }; const v = new T.Vector3(), m4 = new T.Matrix4(), s3 = new T.Vector3(), q = new T.Quaternion(), bb = new T.Box3();
  try { sc.updateMatrixWorld(true); sc.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || /^road_|^garden|^mount_/.test(o.name)) return; for (const k in K.RB) for (let p = o; p; p = p.parent) if (p === K.RB[k].node) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, s3); if (hb * s3.y > .8 && rb * s3.x < 9) tall.push([v.x, v.z, Math.min(2.5, rb * s3.x * .7)]); else if (hb * s3.y > .04 && low.length < 8000) low.push(v.x, v.z); } }
    else { bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bb.max.y - bb.min.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; if (h > .6 && r < 9 && bb.min.y > -2) tall.push([(bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, Math.min(3.2, r * .85)]); else if (h > .025 && r < 3 && bb.min.y > -2) low.push((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2); } }); } catch (e) { ERR('obs', e); }
  return { tall, low };
}
function findPlot(sim, ground, obs) {
  const yard = sim.pl.yard, bays = sim.YP && sim.YP.bays || [], site = (() => { try { return li().repair.site(); } catch (e) { return null; } })(); let F = null; try { F = li().world.camp(); } catch (e) { F = null; }
  const SO = sceneObs(); obs = obs.concat(SO.tall); S.obsN = obs.length; let best = null; const dbg = S.findInfo = { tried: 0, ground: 0, obs: 0, bay: 0, shape: 0, tall: SO.tall.length, low: SO.low.length / 2, big: SO.tall.filter(o => o[2] > 2.4).length };
  for (const R of [9, 11, 13, 7.5, 15, 17, 19, 21, 23, 25, 28]) { for (let a = 0; a < 24; a++) { const cx = yard.x + Math.sin(a * PI / 12) * R, cz = yard.z + Math.cos(a * PI / 12) * R;
      for (let y = 0; y < 8; y++) { const yaw = y * PI / 4, P = { x: cx - Math.sin(yaw) * 1.5 - Math.cos(yaw) * 1.1, z: cz - Math.cos(yaw) * 1.5 + Math.sin(yaw) * 1.1, yaw }; dbg.tried++; if (!M.checkPlot(ground, P).ok) { dbg.ground++; continue; }
        let lo = 1e9, hi = -1e9, bad = false; for (let s = -1.4; s <= 4.4 && !bad; s += .7) for (let u = -1; u <= 3.2; u += .7) { const q = M.at(P, s, u), h = li().H(q.x, q.z); lo = Math.min(lo, h); hi = Math.max(hi, h);
          for (const o of obs) if (hyp(o[0] - q.x, o[1] - q.z) < o[2] + .9) { bad = true; dbg.obs++; break; } for (const b of bays) if (hyp(b.x - q.x, b.z - q.z) < 4.5) { bad = true; dbg.bay++; break; }
          if (F && hyp(F.x - q.x, F.z - q.z) < 4.5) bad = true; if (site && hyp(site.ox - q.x, site.oz - q.z) < 7) bad = true; }
        if (!bad && (lo < .9 || hi - lo > .4)) dbg.shape++; if (bad || lo < .9 || hi - lo > .4) continue; let nl = 0; const cq = M.at(P, 1.5, 1.6); for (let i = 0; i < SO.low.length; i += 2) { const dd = hyp(SO.low[i] - cq.x, SO.low[i + 1] - cq.z); if (dd < 2.9) nl += 8; else if (dd < 4.2) nl++; } const sc = Math.min(nl, 40) * .12 + (hi - lo) * 8 + Math.abs(R - 10) * .08 + (F ? hyp(F.x - cx, F.z - cz) * .02 : 0); if (!best || sc < best.sc) best = { P, sc, R }; } }
    if (best && best.sc < .9 && R >= 13) break; }
  return best;
}
function setup(sim) {
  K = KIT(); T = K.T(); Object.assign(K.PAL, PAINT);
  const yard = sim.pl.yard, items = (() => { try { return li().world.items(); } catch (e) { return null; } })(), obs = [];
  if (items) { for (const t of items.trees || []) obs.push([t[0], t[1], 1.5]); for (const t of items.shrubs || []) obs.push([t[0], t[1], .7]); for (const t of items.houses || []) obs.push([t[0], t[1], 6]); for (const t of items.tents || []) obs.push([t[0], t[1], 3.2]); for (const t of items.rocks || []) obs.push([t[0], t[1], 1.6]); }
  const blocked = (x, z) => { for (const o of obs) if (hyp(o[0] - x, o[1] - z) < o[2]) return true; return false; };
  const Gd = LM.makeGround({ x0: yard.x - 24, z0: yard.z - 24, w: 16, h: 16, H: (x, z) => li().H(x, z), blocked }), ground = { ok: (x, z) => LM.drivable(Gd, x, z) }; S.ground = ground;
  const tankQ = Q0.get('gardentank'), opt = tankQ !== null && tankQ !== '' ? { tankL: Number(tankQ) } : {};
  if (Q0.get('gardennew') === '1') { try { localStorage.removeItem(SKEY); } catch (e) { /* no storage */ } }
  else { let str = null; try { str = localStorage.getItem(SKEY); } catch (e) { str = null; } if (str) { const r = M.load(str); if (r.ok && M.checkPlot(ground, r.G.plot).ok) { G = r.G; S.restored = true; S.logSeen = G.log.length; S.lastTool = M.toolOf(G); } else S.badSave = r.ok ? 'the ground has changed' : r.text; } }
  if (!G) { const f = findPlot(sim, ground, obs); if (!f) { S.failed = 'no open, level, dry ground beside the camp'; return; } G = M.create(Object.assign({ x: f.P.x, z: f.P.z, yaw: f.P.yaw, ground }, opt)); if (G.phase === 'refused') S.failed = G.why; }
  S.grp = K.group('garden', K.world());
  buildCorners(); buildSoil(); buildSeeds(); buildSpray(); buildUi(); S.ready = true; root.LI_GARDEN.on = true;
  window.addEventListener('pagehide', () => save(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
}
const H = (x, z) => K.H(x, z);
const P3 = (s, u, up) => { const q = M.at(G.plot, s, u); return new T.Vector3(q.x, H(q.x, q.z) + (up || 0), q.z); };
function save(now) { if (!G || G.phase === 'suggested' || G.phase === 'refused' || S.cleared) return; try { localStorage.setItem(SKEY, M.save(G)); S.saves++; } catch (e) { /* no storage: the plot lives for this visit */ } }

/* ---------------------------------------------------------------- stakes and string ---------------------------------------------------------------- */
function stakeInto(a, p, i, flag) { a.box(.08, .7, .08, p.x, p.y + .31, p.z, i % 2 ? 'wood' : 'wood2', 0, .5 + i, .05 * (i % 3 - 1)); a.box(.1, .12, .1, p.x, p.y + .62, p.z, 'red', 0, .5 + i, 0); if (flag) a.box(.3, .18, .03, p.x + .17 * Math.cos(.5 + i), p.y + .8, p.z - .17 * Math.sin(.5 + i), 'yellow', 0, .5 + i, 0); }
function stringInto(a, A, B, yA, yB, col) { const n = Math.max(1, Math.ceil(A.distanceTo(B) / .6)); let prev = new T.Vector3(A.x, A.y + yA, A.z);
  for (let k = 1; k <= n; k++) { const f = k / n, x = A.x + (B.x - A.x) * f, z = A.z + (B.z - A.z) * f, y = Math.max(H(x, z) + .1, A.y + yA + (B.y + yB - A.y - yA) * f - .05 * Math.sin(f * PI)); a.span([prev.x, prev.y, prev.z], [x, y, z], .035, .035, col); prev.set(x, y, z); } }
function buildCorners() {
  const cs = M.corners(G.plot).map(q => new T.Vector3(q.x, H(q.x, q.z), q.z));
  const m = K.part('garden_corner_stakes', a => { cs.forEach((p, i) => stakeInto(a, p, i, true)); for (let i = 0; i < 4; i++) stringInto(a, cs[i], cs[(i + 1) % 4], .5, .5, 'red'); });
  S.grp.add(m); S.corners = m;
}
/* the row stakes and their strings: drawn from the model's counts (stakes in the ground, metres of string paid out) */
const rowDir = r => r === 0 ? 1 : -1, rowStart = r => rowDir(r) > 0 ? M.cellS(0) : M.cellS(C.N - 1);
function rowStakes() {
  const key = G.rows.map(r => r.stakes + ':' + r.string.toFixed(1)).join(); if (key === S.rowKey) return; S.rowKey = key;
  if (S.rowMesh) { S.rowMesh.geometry.dispose(); S.grp.remove(S.rowMesh); S.rowMesh = null; } if (!G.rows.some(r => r.stakes)) return;
  S.rowMesh = K.part('garden_row_stakes', a => { G.rows.forEach((row, r) => { const d = rowDir(r), s0 = rowStart(r) - d * .32, off = row.u + (r === 0 ? -.28 : .28);
    if (row.stakes >= 1) stakeInto(a, P3(s0, off), r * 2, false); if (row.stakes >= 2) stakeInto(a, P3(s0 + d * (C.LEN - .5 + .64), off), r * 2 + 1, false);
    if (row.string > .05) { const s1 = row.stakes >= 2 ? s0 + d * (C.LEN - .5 + .64) : s0 + d * (row.string + .32); stringInto(a, P3(s0, off), P3(s1, off), .5, row.stakes >= 2 ? .5 : .42, 'cream'); } }); });
  S.rowMesh.castShadow = true; S.grp.add(S.rowMesh);
}

/* ---------------------------------------------------------------- the soil: one mesh, drawn where the tiller has passed, dark where it is wet ---------------------------------------------------------------- */
const NS = 4, NV = 7, LATS = [-1, -.72, -.38, 0, .38, .72, 1], RIDGE = [0, .5, 1, .55, 1, .5, 0], DRYC = [.50, .39, .27], WETC = [.25, .175, .115];
function buildSoil() {
  const secs = C.N * NS + 1, n = C.CROPS.length * secs * NV, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
  for (let r = 0; r < C.CROPS.length; r++) for (let j = 0; j < secs - 1; j++) for (let k = 0; k < NV - 1; k++) { const a = r * secs * NV + j * NV + k, b = a + NV; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.name = 'garden_soil'; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1; S.grp.add(m); S.soil = m; S.soilInfo = { tilled: 0, wet: 0, dark: 0 };
}
function updateSoil() {
  const key = G.rows.map(r => r.cells.map(c => (c.tilled ? 1 : 0) + ':' + Math.round(c.water / 40)).join()).join('|'); if (key === S.soilKey) return; S.soilKey = key;
  const g = S.soil.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, secs = C.N * NS + 1, h3 = K.hash3, info = { tilled: 0, wet: 0, dark: 0 };
  G.rows.forEach((row, r) => { for (let j = 0; j < secs; j++) { const s = j * C.CELL / NS, ci = clamp(Math.floor((s - 1e-6) / C.CELL), 0, C.N - 1), cj = clamp(Math.floor((s + 1e-6) / C.CELL), 0, C.N - 1), c0 = row.cells[ci], c1 = row.cells[cj];
      const til = c0.tilled || c1.tilled, both = c0.tilled && c1.tilled, wet = clamp(((c0.tilled ? c0.water : 0) + (c1.tilled ? c1.water : 0)) / ((c0.tilled ? 1 : 0) + (c1.tilled ? 1 : 0) || 1) / C.WET_TO, 0, 1);
      for (let k = 0; k < NV; k++) { const edge = k === 0 || k === NV - 1, lat = LATS[k] * .25 * (edge ? 1 + .25 * h3(j, k, r + 3) : 1), q = M.at(G.plot, s, row.u + lat), o = ((r * secs + j) * NV + k) * 3;
        const y = til ? H(q.x, q.z) + (edge ? -.03 : .03 + RIDGE[k] * .05 * (both ? 1 : .5) + .025 * (h3(j, k, r + 11) - .5)) : H(q.x, q.z) - .12, mot = (h3(j, k, r + 17) - .5) * .09 * (1 - wet * .5);
        pos[o] = q.x; pos[o + 1] = y; pos[o + 2] = q.z; for (let c = 0; c < 3; c++) col[o + c] = lin(clamp(DRYC[c] + (WETC[c] - DRYC[c]) * wet + mot, 0, 1)); } }
    for (const c of row.cells) { if (c.tilled) info.tilled++; if (c.water > 0) info.wet++; info.dark += c.tilled ? clamp(c.water / C.WET_TO, 0, 1) : 0; } });
  info.dark = +(info.dark / (C.N * C.CROPS.length)).toFixed(3); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals(); S.soilInfo = info;
}

/* ---------------------------------------------------------------- seeds, plants, spray ---------------------------------------------------------------- */
function buildSeeds() {
  const n = C.N * C.CROPS.length, me = S.seeds = new T.InstancedMesh(new T.IcosahedronGeometry(.5, 0), new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: .8 }), n); me.name = 'garden_seeds'; me.frustumCulled = false; me.castShadow = true; S.grp.add(me);
  const col = new T.Color(); for (let i = 0; i < n; i++) me.setColorAt(i, col.setHex(i < C.N ? 0xe2b93b : 0x3a2c22).convertSRGBToLinear()); me.count = n; S.m4 = new T.Matrix4(); S.q4 = new T.Quaternion(); S.v3 = new T.Vector3(); S.s3 = new T.Vector3();
}
function buildSpray() {
  const n = 48, me = S.spray = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0xbfe0ee, roughness: .2, metalness: 0, transparent: true, opacity: .85 }), n); me.name = 'garden_spray'; me.frustumCulled = false; me.count = 0; S.grp.add(me);
}
/* a blade from p, len long, leaning out by lean toward direction a (two straight pieces, the second drooping) */
function blade(a, p, len, ang, lean, w, col, droop) { const dx = Math.sin(ang), dz = Math.cos(ang), m = [p[0] + dx * len * .5 * lean, p[1] + len * .62, p[2] + dz * len * .5 * lean], e = [p[0] + dx * len * (lean + .12), p[1] + len * (droop ? .5 : .95), p[2] + dz * len * (lean + .12)]; a.span(p, m, w, .014, col); a.span(m, e, w * .7, .012, col); }
function plantMesh(crop, st, i) {
  const h = k => K.hash3(i, k, crop === 'corn' ? 31 : 47);
  return K.part('garden_plant_' + crop, a => {
    if (crop === 'corn') {
      if (st === 1) { blade(a, [0, 0, 0], .13, h(1) * 6, .45, .035, 'leaf2'); blade(a, [0, 0, 0], .11, h(1) * 6 + PI, .45, .035, 'leaf2'); }
      else if (st === 2) { a.box(.022, .14, .022, 0, .07, 0, 'stalk'); for (let k = 0; k < 4; k++) blade(a, [0, .04 + k * .03, 0], .26 + .05 * h(k), k * PI / 2 + h(9) * 2, .5, .05, k % 2 ? 'leaf' : 'leaf2', false); }
      else if (st === 3) { a.box(.035, .7, .035, 0, .35, 0, 'stalk'); for (let k = 0; k < 6; k++) blade(a, [0, .12 + k * .1, 0], .42 + .1 * h(k), k * 2.4 + h(9) * 2, .62, .075, k % 2 ? 'leaf' : 'leaf2', true); blade(a, [0, .68, 0], .3, 1, .2, .05, 'leaf2', false); }
      else { a.box(.05, 1.4, .05, 0, .7, 0, 'stalk'); for (let k = 0; k < 8; k++) blade(a, [0, .18 + k * .15, 0], .55 + .12 * h(k), k * 2.4 + h(9) * 2, .7, .095, k % 2 ? 'leaf' : 'leaf2', true);
        for (const [y, ang] of [[.62, h(20) * 6], [.86, h(20) * 6 + 2.6]]) { const dx = Math.sin(ang) * .075, dz = Math.cos(ang) * .075; a.span([dx * .4, y, dz * .4], [dx * 1.5, y + .2, dz * 1.5], .075, .075, 'husk'); a.span([dx * 1.5, y + .19, dz * 1.5], [dx * 1.9, y + .3, dz * 1.9], .055, .055, 'cob'); a.span([dx * 1.9, y + .3, dz * 1.9], [dx * 2.6, y + .37, dz * 2.6], .02, .02, 'tassel'); }
        for (let k = 0; k < 5; k++) { const ang = k * 1.26 + h(30); a.span([0, 1.38, 0], [Math.sin(ang) * .1, 1.6 + .04 * (k % 2), Math.cos(ang) * .1], .018, .018, 'tassel'); } }
    } else {
      const pc = ['petalR', 'petalY', 'petalW', 'petalB', 'petalY', 'petalR'][i % 6];
      const leafy = (y, len, n) => { for (let k = 0; k < n; k++) blade(a, [0, y + k * .04, 0], len, k * (2 * PI / n) + h(3) * 3, .7, .06, k % 2 ? 'leaf' : 'leaf2', false); };
      if (st === 1) leafy(0, .07, 2);
      else if (st === 2) { a.box(.018, .12, .018, 0, .06, 0, 'stalk'); leafy(.02, .13, 4); }
      else if (st === 3) { a.box(.022, .32, .022, 0, .16, 0, 'stalk'); leafy(.03, .17, 5); a.box(.05, .07, .05, 0, .35, 0, 'leaf2'); a.box(.03, .03, .03, 0, .395, 0, pc); }
      else { const top = .44 + .08 * h(5); a.box(.024, top, .024, 0, top / 2, 0, 'stalk'); leafy(.03, .19, 6); a.cyl(.045, .045, .03, 8, 0, top + .01, 0, pc === 'petalY' ? 'eye' : 'petalY'); for (let k = 0; k < 8; k++) { const ang = k * PI / 4; a.box(.05, .012, .1, Math.sin(ang) * .085, top + .012, Math.cos(ang) * .085, pc, .22, ang, 0); } }
    }
  });
}
function plantsFrame(dt) {
  const n = C.N, info = [];
  G.rows.forEach((row, r) => row.cells.forEach((c, i) => { const id = r * n + i, st = c.seed ? M.stageOf(c.g) : -1, pl = S.plants[id] || (S.plants[id] = { st: -1, mesh: null, sc: 0 });
    if (st !== pl.st) { if (pl.mesh) { pl.mesh.geometry.dispose(); S.grp.remove(pl.mesh); pl.mesh = null; } pl.st = st; if (st >= 1) { pl.mesh = plantMesh(row.crop, st, i); const p = P3(M.cellS(i), row.u, .05); pl.mesh.position.copy(p); pl.mesh.rotation.y = K.hash3(id, 5, 7) * 6; S.grp.add(pl.mesh); pl.sc = .5; } }
    if (pl.mesh) { const want = .62 + .38 * M.stageFrac(c.g); pl.sc += (want - pl.sc) * Math.min(1, dt * 3); pl.mesh.scale.setScalar(pl.sc); const dry = c.water <= 0 && st < 4; pl.lean = (pl.lean || 0) + ((dry ? .35 : 0) - (pl.lean || 0)) * Math.min(1, dt * 1.5); pl.mesh.rotation.z = pl.lean; }
    info.push(st);
    /* the seed: falls from the drill when the model sows it, lies in the soil until it sprouts */
    let y = -5; const p = P3(M.cellS(i), row.u, .075); if (st === 0) { const f = S.seedFall[id]; if (f !== undefined && f < 1) { S.seedFall[id] = Math.min(1, f + dt * 3.2); y = p.y + .3 * (1 - S.seedFall[id]) * (1 - S.seedFall[id]); } else y = p.y; }
    S.s3.set(.05, .04, .05); S.seeds.setMatrixAt(id, S.m4.compose(S.v3.set(p.x, y, p.z), S.q4, S.s3)); }));
  S.seeds.instanceMatrix.needsUpdate = true; S.plantInfo = info;
}
function sprayFrame() {
  const b = G.bot, me = S.spray, tm = S.tools && S.tools.spray_head; if (!b || !b.spraying || !tm || !tm.visible || M.toolOf(G) !== 'spray_head') { if (me.count) { me.count = 0; me.instanceMatrix.needsUpdate = true; } S.sprayN = 0; return; }
  tm.updateMatrixWorld(true); const o = K.lw(tm, 0, -.34, .1), gy = H(o.x, o.z) + .08, n = 48; for (let i = 0; i < n; i++) { const ph = (S.t * 1.9 + K.hash3(i, 1, 5)) % 1, ang = K.hash3(i, 2, 5) * 6.283, rad = (.05 + .2 * Math.sqrt(K.hash3(i, 3, 5))) * ph;
    S.s3.set(.014, .06, .014); me.setMatrixAt(i, S.m4.compose(S.v3.set(o.x + Math.cos(ang) * rad, o.y + (gy - o.y) * ph * ph, o.z + Math.sin(ang) * rad), S.q4, S.s3)); }
  me.count = n; me.instanceMatrix.needsUpdate = true; S.sprayN = n;
}

/* ---------------------------------------------------------------- on the robot: the tank on the chassis socket, the rack, the tools on the wrist, the hose ---------------------------------------------------------------- */
const TOOLDRAW = {
  stake_reel: a => { a.cyl(.035, .035, .1, 8, 0, -.05, 0, 'iron'); a.cyl(.1, .1, .07, 10, 0, -.16, 0, 'wood2', 'x'); a.cyl(.075, .075, .08, 10, 0, -.16, 0, 'red', 'x'); for (const sx of [-1, 1]) a.box(.012, .2, .03, sx * .045, -.1, 0, 'steel'); a.box(.022, .34, .022, 0, -.36, .08, 'steel'); a.box(.04, .03, .04, 0, -.53, .08, 'yellow'); },
  soil_tiller: a => { a.cyl(.05, .06, .1, 8, 0, -.05, 0, 'rust'); a.cyl(.075, .075, .05, 8, 0, -.12, 0, ['cream', .3]); a.box(.2, .05, .07, 0, -.16, 0, 'blue'); for (let k = 0; k < 4; k++) { const x = -.105 + k * .07; a.span([x, -.17, 0], [x, -.3, .1], .034, .03, ['cream', .35]); a.span([x, -.3, .1], [x, -.43, .04], .03, .026, 'steel'); a.span([x, -.43, .04], [x, -.5, -.05], .022, .02, 'steel'); } for (const sx of [-1, 1]) a.box(.03, .04, .04, sx * .11, -.15, 0, 'yellow'); },
  seed_drill: a => { a.cyl(.04, .045, .08, 8, 0, -.04, 0, 'iron'); a.bin(-.24, -.08, .09, .09, .17, .17, .014, 0, 0, ['cream', .25]); a.box(.1, .06, .012, 0, -.16, .08, 'leaf2'); a.cyl(.045, .03, .12, 8, 0, -.3, 0, 'steel'); a.cyl(.03, .014, .1, 8, 0, -.41, 0, 'brass'); a.box(.19, .02, .19, 0, -.075, 0, 'yellow'); },
  spray_head: a => { a.cyl(.035, .035, .1, 8, 0, -.05, 0, 'brass'); a.span([0, -.1, 0], [0, -.2, .1], .05, .05, 'hose'); a.cyl(.05, .13, .1, 12, 0, -.27, .1, ['cream', .25]); a.cyl(.135, .135, .02, 12, 0, -.33, .1, 'brass'); a.cyl(.03, .03, .04, 8, 0, -.12, -.03, 'yellow'); }
};
function ensureArm() {
  const D = K.DM, host = K.RB[G.bot.kind]; if (!host || !host.node) return false;
  if (!D.boom) K.buildBoom();
  if (!S.hose) { for (const ch of D.tool.children) ch.visible = false;   /* (the road's scoop is not on this wrist; the garden tools are drawn by toolsFrame, in the toolbox or at the wrist) */
    S.hose = []; for (let i = 0; i < 12; i++) { const m = K.part('garden_hose', a => a.box(.045, .045, 1, 0, 0, .5, i % 4 === 3 ? 'brass' : 'hose')); m.visible = false; S.grp.add(m); S.hose.push(m); } }
  if (D.host !== host) { D.host = host; D.f = 1; D.fT = 1; D.curl = 0; D.curlT = 0; D.hand.copy(K.lw(host.par, FOLD[0], FOLD[1], FOLD[2])); D.handT.copy(D.hand); S.hp = null; }
  host.sh = null;   /* (road.js would roll the two shell halves sideways whenever its boom is unfolded: here they are the wing cases, moved by wingsFrame alone) */
  /* the arm stands on the collector's tool deck: the point is given in the body's own units and turned into the node's (road.js poses the arm from the node) */
  host.node.updateMatrixWorld(true); const w = K.lw(host.par, BOOM_AT[0], BOOM_AT[1], BOOM_AT[2]); D.mount = host.node.worldToLocal(w).toArray();
  return true;
}
function buildTank() {
  const rb = K.RB[G.bot.kind]; if (!rb || !rb.node) return; if (S.tank && S.tankNode === rb.node) return;
  if (S.tank) { try { S.tank.host.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (S.tank.host.parent) S.tank.host.parent.remove(S.tank.host); } catch (e) { /* gone with its scene */ } S.rebuilds++; S.tierEvents.push('tank drawn again'); }
  const m = RM.mountOf(G.bot.kind, G.team.tankMount), host = K.group('garden_seat_' + G.team.tankMount, rb.par); host.position.set(m.seat[0], m.seat[1], m.seat[2]); host.scale.setScalar(1 / rb.k);
  const cream = ['cream', .2], R = .27, L = .84;
  host.add(K.part('garden_tank', a => {
    for (const sx of [-1, 1]) { for (const sz of [-1, 1]) a.box(.05, .5, .05, sx * .3, -.25, sz * .2, 'iron'); a.span([sx * .3, .02, -.2], [sx * .3, -.46, .3], .06, .05, 'yellow'); a.span([sx * .3, .02, .2], [sx * .3, -.46, .3], .05, .04, 'rust'); a.box(.03, .16, .1, sx * .32, -.46, .31, 'yellow'); }   /* the bracket down to the chassis socket (as the hopper's); it ends 0.36 m ahead of the seat, behind the wing cases: the longer one stood in their way */
    a.box(.7, .04, .05, 0, -.02, -.2, 'iron'); a.box(.7, .04, .05, 0, -.02, .2, 'iron'); for (const sx of [-1, 1]) { a.box(.06, .1, .5, sx * .26, .05, 0, 'blue'); }                                      /* two saddles */
    a.cyl(R, R, L, 14, 0, .1 + R, 0, cream, 'x'); for (const sx of [-1, 1]) { a.cyl(R * .8, R, .05, 14, sx * (L / 2 + .025), .1 + R, 0, 'blue', 'x'); a.cyl(R + .012, R + .012, .06, 14, sx * .2, .1 + R, 0, 'yellow', 'x'); }
    a.cyl(.09, .09, .06, 10, 0, .1 + 2 * R + .02, 0, 'blue'); a.cyl(.07, .07, .03, 10, 0, .1 + 2 * R + .06, 0, 'rust');                                                                                      /* the filler cap */
    a.cyl(.035, .035, .1, 8, L / 2 + .09, .2, 0, 'brass', 'x'); a.box(.03, .08, .03, L / 2 + .1, .26, 0, 'yellow');                                                                                         /* the tap, at the rows' side */
    a.box(.012, .4, .05, L / 2 + .056, .1 + R, .14, 'iron');                                                                                                                                              /* the sight gauge's back */
    a.bin(.0, .14, .2, .3, .22, .32, .014, -L / 2 - .2, 0, ['wood2', 0]); a.box(.19, .1, .012, -L / 2 - .2, .07, 0, 'wood');                                                                                /* the seed box: two compartments */
  }));
  const gauge = K.part('garden_tank_gauge', a => a.box(.02, 1, .034, 0, .5, 0, 'water')); gauge.position.set(L / 2 + .066, .1 + R - .19, .14); host.add(gauge);
  const seeds = {}; C.CROPS.forEach((crop, k) => { const me = new T.InstancedMesh(new T.IcosahedronGeometry(.5, 0), S.seeds.material, C.SEED_BOX); me.name = 'garden_box_seeds'; me.frustumCulled = false; const col = new T.Color(); for (let i = 0; i < C.SEED_BOX; i++) { me.setColorAt(i, col.setHex(crop === 'corn' ? 0xe2b93b : 0x3a2c22).convertSRGBToLinear()); S.s3.set(.045, .035, .045); me.setMatrixAt(i, S.m4.compose(S.v3.set(-L / 2 - .2 + ((i % 2) - .5) * .07, .03 + Math.floor(i / 4) * .035, (k ? .08 : -.08) + ((Math.floor(i / 2) % 2) - .5) * .06), S.q4, S.s3)); } host.add(me); seeds[crop] = me; });
  S.tank = { host, gauge, seeds, L, R }; S.tankNode = rb.node;
}
function onRobotFrame() {
  if (!G.bot || !S.tank) return; const tool = M.toolOf(G), w = M.water(G), sd = M.seeds(G);
  S.tank.gauge.scale.y = Math.max(.001, .38 * w.tank / (C.TANK_L * 1000));
  for (const crop of C.CROPS) S.tank.seeds[crop].count = sd[crop].box;
  /* the hose: from the tank's tap to the wrist, with slack that lies on the ground when the arm is near */
  const D = K.DM, on = G.hose && tool === 'spray_head' && D.tool && D.boom; if (!S.hose) return; if (!on) { for (const m of S.hose) m.visible = false; return; }
  const A = K.lw(S.tank.host, S.tank.L / 2 + .15, .2, 0), B = BW(D.wrist), n = S.hose.length, d = A.distanceTo(B), slack = clamp(3.1 - d, .15, 1.6); let prev = A.clone();
  for (let i = 1; i <= n; i++) { const f = i / n, p = A.clone().lerp(B, f); p.y -= Math.sin(f * PI) * slack * .75; p.y = Math.max(p.y, H(p.x, p.z) + .04); const m = S.hose[i - 1]; m.visible = true; m.position.copy(prev); m.lookAt(p); m.scale.z = Math.max(.01, prev.distanceTo(p)); prev = p; }
}
const HAND_UP = { stake_reel: .95, soil_tiller: .95, seed_drill: .9, spray_head: .95 }, HAND_DOWN = { stake_reel: .56, soil_tiller: .44, seed_drill: .5, spray_head: .95 };
/* THE HAND'S WAY (all in the collector's own units, x to its left, y up, z forward): FOLD where the folded boom's hand lies, over the back; PARK above the slot between the wing cases,
   behind their reach; CARRY beside the robot on the rows' side, where a tool hangs clear of the track while it drives. Over the body the hand goes up to a height, across, and down:
   GATE under the lifted cases (above the tools lying in the box), OVER above the shut cases with a tool hanging from the wrist. */
const FOLD = [0, .74, -.2], PARK = [0, .76, -.27], CARRY = [-.5, .66, .12], GATE = .66, OVER = .78;
const overBody = p => Math.abs(p.x) < .42 && p.z > -.8 && p.z < .55;
function armTick(dt) {
  const D = K.DM; if (!D.boom || !D.host || !D.host.node || !G.bot) return; const b = G.bot, rb = D.host, par = rb.par, h = b.here && !G.ff ? b.hand : null, tool = M.toolOf(G), tau = toolScale(rb);
  par.updateMatrixWorld(true); D.curlT = 0; (S.poseM || (S.poseM = new T.Matrix4())).copy(rb.node.matrixWorld); S.poseNode = rb.node;   /* (where the body is as road.js poses the boom on it: boomFollow) */
  if (!h && !tool) { D.fT = 1; K.handAt(K.lw(par, FOLD[0], FOLD[1], FOLD[2])); S.hp = null; return; }   /* nothing to do and nothing held: the boom folds over the back */
  D.fT = 0; if (!S.hp) { S.hp = new T.Vector3(FOLD[0], FOLD[1], FOLD[2]); D.hand.copy(K.lw(par, FOLD[0], FOLD[1], FOLD[2])); }
  let goal, slow = false;
  if (!h) goal = new T.Vector3(CARRY[0], CARRY[1], CARRY[2]);
  else if (h.park) goal = new T.Vector3(PARK[0], PARK[1], PARK[2]);
  else if (h.box) { goal = socketAt(h.box); slow = true; }
  else if (h.rack) goal = par.worldToLocal(S.tank ? K.lw(S.tank.host, -S.tank.L / 2 - .1, .95, 0) : K.lw(par, -.3, 1, -.5));
  else { const row = G.rows[h.row], q = M.at(G.plot, h.s, row.u), up = h.down ? (HAND_DOWN[tool] || .6) - (tool === 'spray_head' ? 0 : (1 - tau) * .5) : HAND_UP[tool] || .9; goal = par.worldToLocal(new T.Vector3(q.x, H(q.x, q.z) + up, q.z)); }
  const p = S.hp, open = M.doors(G).open > 0, Yc = open ? GATE : Math.max(OVER, goal.y);
  for (let left = dt; left > 1e-6; left -= 1 / 30) {   /* (in thirtieths of a second, so the way is the same on a slow device) */
    const v = (slow || open ? 1.5 : 2) / rb.k * Math.min(1 / 30, left), dxz = hyp(goal.x - p.x, goal.z - p.z), stepY = y => { const d = y - p.y; p.y += Math.abs(d) <= v ? d : Math.sign(d) * v; };
    if (dxz > .012 && (overBody(p) || overBody(goal))) { if (Math.abs(p.y - Yc) > 1e-4) stepY(Yc); else { const m = Math.min(1, v / dxz); p.x += (goal.x - p.x) * m; p.z += (goal.z - p.z) * m; } }
    else if (dxz > .012) { const d3 = hyp(dxz, goal.y - p.y), m = Math.min(1, v / d3); p.lerp(goal, m); }
    else { p.x = goal.x; p.z = goal.z; stepY(goal.y); } }
  K.handAt(K.lw(par, p.x, p.y, p.z));
}

/* ---------------------------------------------------------------- the wing cases and the toolbox under them ---------------------------------------------------------------- */
/* PIV: the hinge, beside the head and above the deck (so the nose of a case does not dip into the body); PITCH: how far the rear swings up; SPLAY: how far the lifted case leans outward.
   Both together are ONE turn about one fixed, slightly canted axis through the hinge. K0: the scale the page draws the collector at on high quality (the tools are made for that robot). */
const WING = { PIV: [.068, .31, .285], PITCH: 58 * PI / 180, SPLAY: 14 * PI / 180, K0: 2.30445696, FLOOR: .272 };
/* where each tool lies: its socket end (x from the middle, z), how high its axis lies over the tray floor (m), its length (m). All four point forward from the socket. */
const CRADLE = { stake_reel: { x: .14, z: -.15, up: .105, len: .55 }, soil_tiller: { x: .14, z: -.095, up: .085, len: .5 }, seed_drill: { x: .135, z: -.31, up: .105, len: .46 }, spray_head: { x: .135, z: -.315, up: .07, len: .34 } };
const BOOM_AT = [0, .6, .12], REST_D = .68;   /* where the boom's foot stands (the body's own units), and how far along the folded upper arm its rest is (m) */
const toolScale = rb => Math.min(1, rb.k / WING.K0);
const sideOf = id => M.BOX[id].wing === 'left' ? 1 : -1;
const socketAt = id => { const c = CRADLE[id]; return new T.Vector3(sideOf(id) * c.x, WING.FLOOR + c.up / WING.K0, c.z); };
const ease = t => t * t * (3 - 2 * t);
/* the boom's post and rest, made for the scale the body is drawn at now (it is not the same along its three axes, and it changes with the quality) */
function buildMount(W, rb) {
  const host = W.host; for (const m of W.mount || []) { m.geometry.dispose(); if (m.parent) m.parent.remove(m); } W.mountN = (W.mountN || 0) + 1; const n0 = host.children.length;
  rb.par.updateMatrixWorld(true); const e = rb.par.matrixWorld.elements, k = rb.k, ky = hyp(e[4], e[5], e[6]), kz = hyp(e[8], e[9], e[10]), top = BOOM_AT[1] - .11 / ky, zm = BOOM_AT[2], d = REST_D, zr = zm - d * Math.cos(.05) / kz, yr = BOOM_AT[1] + (d * Math.sin(.05) - .055) / ky; W.kyz = [+ky.toFixed(3), +kz.toFixed(3)];   /* (the body is not drawn at the same scale along its three axes) */ W.mountTop = new T.Vector3(0, top, zm); W.restTop = new T.Vector3(0, yr, zr);
    host.add(K.part('garden_boom_post', q => { q.box(.07, top - .25, .07, 0, (top + .25) / 2, zm, 'iron'); q.box(.086, .014, .086, 0, top - .007, zm, 'yellow'); q.box(.09, .03, .1, 0, .285, zm, 'rust'); q.span([0, .29, zm - .09], [0, top - .06, zm - .03], .03, .02, 'iron'); }));
    host.add(K.part('garden_boom_rest', q => { q.box(.03, yr - .04 - .25, .03, 0, (yr - .04 + .25) / 2, zr, 'iron'); q.box(.06, .025, .07, 0, .28, zr, 'rust'); }));
    /* the saddle slides on its post (a sleeve, 0.1 long): on a slope the folded boom keeps to the horizon while the body tilts, and the saddle comes up or down to it */
    W.saddle = K.part('garden_boom_saddle', q => { q.box(.044, .1, .044, 0, -.057, 0, 'blue'); q.box(.16 / k, .014, .05, 0, -.007, 0, 'yellow'); for (const sx of [-1, 1]) q.box(.012, .035, .05, sx * (.066 / k + .006), .01, 0, 'yellow'); }); W.saddle.position.copy(W.restTop); host.add(W.saddle);
  W.mount = host.children.slice(n0);
}
function buildWings() {
  const rb = K.RB[G.bot.kind]; if (!rb || !rb.node) return; if (S.wing && S.wing.node === rb.node) return;
  if (S.wing) { try { S.wing.host.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (S.wing.host.parent) S.wing.host.parent.remove(S.wing.host); for (const w of S.wing.sides) { w.hinge.geometry.dispose(); w.liner.geometry.dispose(); for (const o of [w.hinge, w.liner]) if (o.parent) o.parent.remove(o); } } catch (e) { /* gone with its scene */ } S.tierEvents.push('wings drawn again'); }
  if (!S.tools) { S.tools = {}; for (const id of M.TOOLS) { const m = K.part('garden_tool_' + id, TOOLDRAW[id]); m.visible = false; S.grp.add(m); S.tools[id] = m; } S.linerMat = new T.MeshStandardMaterial({ color: new T.Color(0xc9bd9c).convertSRGBToLinear(), roughness: .9, metalness: .05, side: T.DoubleSide, flatShading: true }); }
  const host = K.group('garden_toolbox', rb.par), W = S.wing = { node: rb.node, host, sides: [] }, F = WING.FLOOR, u = 1 / WING.K0;
  host.add(K.part('garden_toolbox_tray', a => {
    for (const sx of [-1, 1]) { a.box(.125, .01, .43, sx * .148, F - .005, -.055, 'cream'); a.box(.06, .01, .05, sx * .118, F - .005, -.295, 'cream');                                         /* the tray floor, on the deck */
      a.box(.008, .022, .49, sx * .083, F + .006, -.085, 'blue'); a.box(.008, .018, .4, sx * .213, F + .004, -.06, 'blue'); a.box(.12, .018, .008, sx * .15, F + .004, .158, 'blue');     /* its lips */
      for (const id of M.TOOLS) if (sideOf(id) === sx) { const c = CRADLE[id], x = sx * c.x, y = F + c.up * u; a.box(.05, c.up * u * .9, .012, x, F + c.up * u * .45 - .012, c.z + .02, 'yellow'); a.box(.012, .02, .012, x - .02, y, c.z + .02, 'yellow'); a.box(.012, .02, .012, x + .02, y, c.z + .02, 'yellow');   /* a saddle and two clips under each socket */
        a.box(.07, .014, .012, x, F + .007, c.z + c.len * u * .8, 'wood'); } }                                                                                                              /* a rest for the far end */
  }));
  host.add(K.part('garden_wing_post', a => { a.box(.05, WING.PIV[1] - .24, .03, 0, (WING.PIV[1] + .26) / 2, WING.PIV[2], 'iron'); a.cyl(.011, .011, .15, 8, 0, WING.PIV[1], WING.PIV[2], 'steel', 'x'); for (const sx of [-1, 1]) a.cyl(.016, .016, .012, 8, sx * .05, WING.PIV[1], WING.PIV[2], 'yellow', 'x'); }));   /* the hinge post between the noses of the cases, just behind the head, and its pin */
  /* ONE arm (owner, 6 December, from his iPad): the garden's arm is the striped boom. The model's own small arm and claw are not drawn at all in the garden; its slot between the cases
     carries the boom's mount: a post from the deck up to the boom's foot, and a rest the folded boom lies on. Both are narrower than the gap between the cases. */
  W.arm = rb.node.getObjectByName('arm_base') || null; if (W.arm) W.arm.visible = false;
  buildMount(W, rb);
  const a = rb.node.getObjectByName('shell_l'), b = rb.node.getObjectByName('shell_r');
  if (a && b) for (const [sh, sx] of [[a, 1], [b, -1]]) {
    if (!sh.userData.gardenBlades) sh.userData.gardenBlades = stripBlades(sh);
    if (!sh.userData.gardenPos0) sh.userData.gardenPos0 = sh.position.clone(); const p0 = sh.userData.gardenPos0, piv = new T.Vector3(sx * WING.PIV[0], WING.PIV[1], WING.PIV[2]), L = (x, y, z) => [sx * x - p0.x, y - p0.y, z - p0.z];
    const liner = new T.Mesh(linerGeo(sh.geometry, new T.Vector3(sx * .15 - p0.x, .3 - p0.y, -.04 - p0.z)), S.linerMat); liner.name = 'garden_wing_liner'; liner.frustumCulled = false; sh.add(liner);   /* the inside of the case, painted pale (the model's own inside is baked nearly black) */
    const hinge = K.part('garden_wing_hinge', q => { const P = L(WING.PIV[0], WING.PIV[1], WING.PIV[2]), A = L(.082, .35, .235), B = L(.088, .392, .19);
      q.cyl(.017, .017, .03, 8, P[0], P[1], P[2], 'rust', 'x'); q.span(P, A, .022, .022, 'iron'); q.span(A, B, .03, .012, 'yellow'); });   /* the knuckle on the pin and the arm that carries the case */
    sh.add(hinge);
    const strut = K.part('garden_wing_strut', q => q.box(.011, .011, 1, 0, 0, .5, 'steel')), body = K.part('garden_wing_strut', q => q.box(.02, .02, .12, 0, 0, .06, 'blue')); host.add(strut); host.add(body);   /* a gas strut from the deck to the case */
    W.sides.push({ sh, sx, p0, piv, liner, hinge, strut, body, foot: new T.Vector3(sx * .074, F + .004, .1), eye: new T.Vector3(sx * .074 - p0.x, .33 - p0.y, -.02 - p0.z),
      qOpen: new T.Quaternion().setFromEuler(new T.Euler(WING.PITCH, 0, -sx * WING.SPLAY, 'ZXY')), t: 0 }); }
}
/* The model has a repair patch on the right case and a strip of tape on the left: each a thin tilted slab, half sunk in the dome, so that one edge stands out of the solar cells like a blade
   (the owner took them for tools poking through the shut case). In the garden the case is drawn without them: slabs are the separate pieces of the mesh with 8 corners and 12 faces that are
   over 0.04 long (the patch, the tape strip, and the tape over the cracked cell). The mesh of the model itself is not touched (the case gets its own list of faces). Returns how many were left out. */
function stripBlades(sh) {
  const g = sh.geometry, pa = g.attributes.position, ix = g.index, n = ix ? ix.count : pa.count, id = new Map(), vid = [], par = [], find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let i = 0; i < pa.count; i++) { const k = Math.round(pa.getX(i) * 2000) + ',' + Math.round(pa.getY(i) * 2000) + ',' + Math.round(pa.getZ(i) * 2000); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } vid.push(id.get(k)); }
  const at = i => ix ? ix.getX(i) : i; for (let i = 0; i < n; i += 3) { const a = find(vid[at(i)]); par[find(vid[at(i + 1)])] = a; par[find(vid[at(i + 2)])] = a; }
  const C = new Map(); for (let i = 0; i < n; i += 3) { const r = find(vid[at(i)]); let c = C.get(r); if (!c) C.set(r, c = { tris: 0, vs: new Set(), box: new T.Box3() }); c.tris++; for (let j = 0; j < 3; j++) { c.vs.add(vid[at(i + j)]); c.box.expandByPoint(new T.Vector3().fromBufferAttribute(pa, at(i + j))); } }
  const drop = new Set(); for (const [r, c] of C) { const sz = c.box.getSize(new T.Vector3()); if (c.tris === 12 && c.vs.size === 8 && Math.max(sz.x, sz.y, sz.z) > .04) drop.add(r); } if (!drop.size) return 'none';
  const keep = []; for (let i = 0; i < n; i += 3) if (!drop.has(find(vid[at(i)]))) keep.push(at(i), at(i + 1), at(i + 2)); const ng = g.clone(); ng.setIndex(keep); sh.geometry = ng; return drop.size;
}
/* the faces of a case that look into its hollow (toward c), lifted a few millimetres off the model's own inside */
function linerGeo(g, c) {
  const pa = g.attributes.position, ix = g.index, n = ix ? ix.count : pa.count, P = [], a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), nn = new T.Vector3(), m = new T.Vector3();
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(pa, ix ? ix.getX(i) : i); b.fromBufferAttribute(pa, ix ? ix.getX(i + 1) : i + 1); d.fromBufferAttribute(pa, ix ? ix.getX(i + 2) : i + 2); nn.copy(b).sub(a).cross(m.copy(d).sub(a)); if (nn.lengthSq() < 1e-12) continue; nn.normalize(); m.copy(a).add(b).add(d).multiplyScalar(1 / 3);
    if (nn.dot(m.sub(c).negate().normalize()) < .12) continue; for (const v of [a, b, d]) P.push(v.x + nn.x * .004, v.y + nn.y * .004, v.z + nn.z * .004); }
  /* only faces that have the case itself over them are its inside: a face of the OUTSIDE that happens to look toward the hollow (a patch, a rib) would show as a pale blade on the shut case */
  const probe = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), up = new T.Vector3(0, 1, 0), Q = []; probe.updateMatrixWorld(true); ray.far = 2;
  for (let i = 0; i < P.length; i += 9) { let ok = true; for (let j = 0; j < 9 && ok; j += 3) { a.set((P[i] + P[i + 3] + P[i + 6]) / 3, (P[i + 1] + P[i + 4] + P[i + 7]) / 3, (P[i + 2] + P[i + 5] + P[i + 8]) / 3).lerp(b.set(P[i + j], P[i + j + 1], P[i + j + 2]), .9); ray.set(a, up); if (!ray.intersectObject(probe, false).length) ok = false; } if (ok) for (let j = 0; j < 9; j++) Q.push(P[i + j]); }
  probe.material.dispose(); const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); o.computeVertexNormals(); return o;
}
const wingT = (w, o) => ease(clamp(o * 1.1 - (w.sx < 0 ? .1 : 0), 0, 1));   /* the right case follows the left a moment later */
function poseWing(w, t) { const q = (S.q1 || (S.q1 = new T.Quaternion())).identity().slerp(w.qOpen, t); w.sh.quaternion.copy(q); w.sh.position.copy(w.p0).sub(w.piv).applyQuaternion(q).add(w.piv); w.t = t; }
/* road.js stands the boom on the body where the body is at each step of the work; the camp then draws the body a little behind that when it drives (it eases the body along). So the
   boom is carried, whole, from where the body was posed to where the body is drawn: its foot stays on its post. BW: a point of the posed boom, where it is drawn. */
function boomFollow() {
  const D = K.DM, g = D.boom, rb = G && G.bot && K.RB[G.bot.kind], bd = S.bd || (S.bd = new T.Matrix4()); bd.identity(); if (!g) return;
  if (rb && rb.node && D.host === rb && S.poseM && S.poseNode === rb.node) { rb.node.updateMatrixWorld(true); bd.copy(S.poseM).invert().premultiply(rb.node.matrixWorld); }
  g.matrixAutoUpdate = false; g.matrix.copy(bd); g.updateMatrixWorld(true);
}
const BW = v => S.bd ? v.clone().applyMatrix4(S.bd) : v.clone();
function wingsFrame() {
  const W = S.wing; if (!W) return; const b = G.bot, o = M.doors(G).open, mine = !!(b && (b.here || o > 0)), rb = K.RB[b.kind]; if (rb) rb.sh = null;
  for (const w of W.sides) { if (mine) poseWing(w, wingT(w, o)); else { w.sh.position.copy(w.p0); w.t = 0; }
    const e = w.eye.clone().applyQuaternion(w.sh.quaternion).add(w.sh.position), d = e.clone().sub(w.foot), len = d.length(); d.normalize(); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d);
    w.strut.position.copy(w.foot); w.strut.quaternion.copy(q); w.strut.scale.z = len; w.body.position.copy(w.foot); w.body.quaternion.copy(q); }
  if (rb && rb.node === W.node && W.kyz) { rb.par.updateMatrixWorld(true); const e = rb.par.matrixWorld.elements, ky = hyp(e[4], e[5], e[6]), kz = hyp(e[8], e[9], e[10]); if (Math.abs(ky / W.kyz[0] - 1) > .004 || Math.abs(kz / W.kyz[1] - 1) > .004) buildMount(W, rb); }
  if (W.arm) W.arm.visible = false;
  for (const w of W.sides) w.liner.visible = w.t > 0;   /* (the lining is the inside: drawn only while a case is off its seat) */
  if (W.saddle) { const D = K.DM, u = D.boom && D.boom.userData; let y = W.restTop.y; if (u && rb && D.host === rb && D.f >= .999) { const bp = BW(u.base.position), q = bp.clone().addScaledVector(BW(u.el.position).sub(bp).normalize(), REST_D); q.y -= .055; y = clamp(rb.par.worldToLocal(q).y, W.restTop.y - .045, W.restTop.y + .045); } W.saddle.position.y = y; }
  const bm = boomSeat(); if (bm) { const m = S.boomMax || (S.boomMax = { foot: 0, rest: 0, n: 0 }); m.n++; m.foot = Math.max(m.foot, bm.foot); if (bm.rest !== null) m.rest = Math.max(m.rest, bm.rest); }
  if (o > 0) wingWatch();
}
/* measured on what is drawn: how far the underside of the boom's foot is from the top of its post, and (folded) the underside of the upper arm from its rest (m) */
function boomSeat() {
  const W = S.wing, D = K.DM, b = G && G.bot, rb = b && K.RB[b.kind]; if (!W || !W.mountTop || !D.boom || !rb || D.host !== rb) return null; const u = D.boom.userData, par = rb.par; par.updateMatrixWorld(true);
  const bp = BW(u.base.position), foot = bp.clone(); foot.y -= .11; const out = { foot: +foot.distanceTo(K.lw(par, W.mountTop.x, W.mountTop.y, W.mountTop.z)).toFixed(4), rest: null, fold: +D.f.toFixed(3) };
  if (D.f >= .999) { const dir = BW(u.el.position).sub(bp).normalize(), q = bp.clone().addScaledVector(dir, REST_D); q.y -= .055; out.restAt = par.worldToLocal(q.clone()).toArray().map(x => +x.toFixed(3)); out.restWant = [W.restTop.x, W.saddle ? W.saddle.position.y : W.restTop.y, W.restTop.z].map(x => +x.toFixed(3)); out.rest = +q.distanceTo(K.lw(par, W.restTop.x, W.saddle ? W.saddle.position.y : W.restTop.y, W.restTop.z)).toFixed(4); }
  return out;
}
/* the tools: each lies in its cradle, or hangs from the wrist. Lifted by its socket out of the cradle it tips up as it rises, its far end resting until it hangs free. */
function toolsFrame() {
  if (!S.tools) return; const b = G.bot, rb = b && K.RB[b.kind], D = K.DM; if (!rb || !rb.node || !S.wing || S.wing.node !== rb.node) { for (const id of M.TOOLS) S.tools[id].visible = false; return; }
  const par = rb.par; par.updateMatrixWorld(true); const pq = par.getWorldQuaternion(new T.Quaternion()), tau = toolScale(rb), held = M.toolOf(G), open = M.doors(G).open > 0;
  for (const id of M.TOOLS) { const m = S.tools[id], sl = socketAt(id), soc = K.lw(par, sl.x, sl.y, sl.z), lie = pq.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -PI / 2));
    m.visible = true; m.scale.setScalar(tau);
    if (id !== held || !D.boom) { m.position.copy(soc); m.quaternion.copy(lie); continue; }
    const wr = BW(D.wrist), wl = par.worldToLocal(wr.clone()), r = hyp(wl.x - sl.x, wl.z - sl.z), hgt = wr.y - soc.y, len = CRADLE[id].len * tau, hang = new T.Quaternion().setFromEuler(new T.Euler(0, D.P || 0, 0));
    m.position.copy(wr);
    if (open && r < .05 && hgt < len + .22 * tau) { const phi = Math.asin(clamp(hgt / len, 0, 1)), q = pq.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), phi - PI / 2)); m.quaternion.copy(q.slerp(hang, clamp((hgt - len) / (.2 * tau), 0, 1))); }
    else m.quaternion.copy(hang); }
}
/* the model is told where the wrist really is: at which tool's cradle, if any (a reach into the toolbox ends only when the wrist is there) */
function armReport() { const b = G.bot, D = K.DM, rb = b && K.RB[b.kind]; if (!b) return; let at = null; if (D.boom && rb && rb.node && D.host === rb && D.f < .1) for (const id of M.TOOLS) { const sl = socketAt(id); if (D.wrist.distanceTo(K.lw(rb.par, sl.x, sl.y, sl.z)) < .05) at = id; } b.arm = { at }; }
/* a tool has changed hands in the model: how far was the wrist from that tool's cradle, and were the cases lifted? (kept for the test: no tool comes to the wrist without the reach) */
function swapWatch() {
  const tool = M.toolOf(G); if (tool === S.lastTool) return; const id = tool || S.lastTool, D = K.DM, rb = K.RB[G.bot.kind]; let dist = null;
  if (D.boom && rb && rb.node && G.bot.here) { const sl = socketAt(id); dist = +D.wrist.distanceTo(K.lw(rb.par, sl.x, sl.y, sl.z)).toFixed(3); }
  S.swaps.push({ from: S.lastTool, to: tool, dist, open: M.doors(G).open, t: +G.t.toFixed(2) }); S.lastTool = tool;
}
/* MEASURED, not prevented: with the cases off their seats, how near do they come to the arm (its two links and the tool on the wrist)? The smallest gap seen is kept. */
const segDist = (p, a, b) => { const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1); return p.distanceTo(a.clone().addScaledVector(ab, t)); };
function wingWatch() {
  const W = S.wing, D = K.DM; if (!W || !W.sides.length || !D.boom || !D.host || D.f > .5) return; const u = D.boom.userData, Mb = BW(u.base.position), E = BW(u.el.position), Wp = BW(D.wrist), v = new T.Vector3(), held = M.toolOf(G), tm = held && S.tools[held];
  let arm = 1e9, tool = 1e9; if (tm) tm.updateMatrixWorld(true); const tip = tm ? K.lw(tm, 0, -CRADLE[held].len, 0) : null;
  for (const w of W.sides) { w.sh.updateMatrixWorld(true); const pa = w.sh.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) { v.fromBufferAttribute(pa, i).applyMatrix4(w.sh.matrixWorld);
      arm = Math.min(arm, segDist(v, Mb, E) - .06, segDist(v, E, Wp) - .055); if (tip) tool = Math.min(tool, segDist(v, Wp, tip)); } }
  const m = S.wingMin || (S.wingMin = { arm: 1e9, tool: 1e9, n: 0 }); m.n++; if (arm < m.arm) { m.arm = +arm.toFixed(3); m.armAt = (G.job && G.job.ph) + ' ' + M.doors(G).open.toFixed(2); } if (tool < m.tool) { m.tool = +tool.toFixed(3); m.toolAt = (G.job && G.job.ph) + ' ' + M.doors(G).open.toFixed(2); }
}
/* the cases against the rest of the robot, through the whole swing (eleven steps): corners of a case found inside the head, the lamp, the hopper, the tank and its bracket, the boom's foot,
   the other case; and how far the lowest corner goes under the deck. Also: is every corner of every tool and of the tray under a shut case (a ray straight up must meet the lining)? */
function wingInfo(full) {
  const W = S.wing, b = G && G.bot, rb = b && K.RB[b.kind]; if (!W || !rb || !rb.node) return null; const par = rb.par, o = M.doors(G).open; par.updateMatrixWorld(true); const inv = new T.Matrix4().copy(par.matrixWorld).invert(), v = new T.Vector3();
  const out = { open: o, sides: W.sides.length, t: W.sides.map(w => +w.t.toFixed(3)), min: S.wingMin, swaps: S.swaps.slice(), toolbox: !!W.host.parent, liners: W.sides.filter(w => w.liner.parent === w.sh && w.liner.geometry.attributes.position.count > 60).length, linerTris: W.sides.map(w => w.liner.geometry.attributes.position.count / 3), scale: +toolScale(rb).toFixed(3), boom: boomSeat(), boomMax: S.boomMax || null, blades: W.sides.map(w => w.sh.userData.gardenBlades), kyz: W.kyz, mountN: W.mountN, smallArm: W.arm ? { drawn: !!W.arm.visible } : null, k: +rb.k.toFixed(3) }; if (!W.sides.length) return out;
  for (const w of W.sides) w.qOpen.setFromEuler(new T.Euler(WING.PITCH, 0, -w.sx * WING.SPLAY, 'ZXY')), w.piv.set(w.sx * WING.PIV[0], WING.PIV[1], WING.PIV[2]);   /* (a probe may change WING to try another hinge) */
  const local = (w, t) => { poseWing(w, t); w.sh.updateMatrixWorld(true); const pa = w.sh.geometry.attributes.position, m = new T.Matrix4().multiplyMatrices(inv, w.sh.matrixWorld), P = []; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m); P.push(v.x, v.y, v.z); } return P; };
  /* the motion, measured on the left case: which corner moves least (the hinge end) and which most, and where to */
  { const w = W.sides[0], A = local(w, 0), B = local(w, 1); let lo = 1e9, hi = -1, li = 0, hiI = 0, zmin = 1e9, zmax = -1e9; for (let i = 0; i < A.length; i += 3) { const d = hyp(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2]); if (d < lo) { lo = d; li = i; } if (d > hi) { hi = d; hiI = i; } zmin = Math.min(zmin, A[i + 2]); zmax = Math.max(zmax, A[i + 2]); }
    const head = rb.node.getObjectByName('head'), hp = head ? v.setFromMatrixPosition(head.matrixWorld).applyMatrix4(inv).clone() : null, ax = new T.Vector3(w.qOpen.x, w.qOpen.y, w.qOpen.z).normalize();
    out.motion = { still: [A[li], A[li + 1], A[li + 2]].map(x => +x.toFixed(3)), stillMoved: +(lo * rb.k).toFixed(3), most: [A[hiI], A[hiI + 1], A[hiI + 2]].map(x => +x.toFixed(3)), mostTo: [B[hiI], B[hiI + 1], B[hiI + 2]].map(x => +x.toFixed(3)), rise: +((B[hiI + 1] - A[hiI + 1]) * rb.k).toFixed(3), outward: +((B[hiI] - A[hiI]) * rb.k).toFixed(3),
      front: +zmax.toFixed(3), rear: +zmin.toFixed(3), hinge: w.piv.toArray(), headAt: hp ? hp.toArray().map(x => +x.toFixed(3)) : null, angle: +(2 * Math.acos(clamp(w.qOpen.w, -1, 1)) * 180 / PI).toFixed(1), axis: ax.toArray().map(x => +x.toFixed(3)) }; }
  if (full) { const boxes = {}, boxOf = (root, skip) => { const bb = new T.Box3(); root.updateMatrixWorld(true); root.traverse(m => { if (m.isMesh && !skip.test(m.name)) { const pa = m.geometry.attributes.position, mm = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < pa.count; i++) bb.expandByPoint(v.fromBufferAttribute(pa, i).applyMatrix4(mm)); } }); return bb; };
    const clouds = {}, cloudOf = root => { const P = []; root.traverse(m => { if (m.isMesh && !/^garden/.test(m.name)) { const pa = m.geometry.attributes.position, mm = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(mm); P.push(v.x, v.y, v.z); } } }); return P; };
    for (const nm of ['head', 'lamp', 'hopper', 'hopper_lid', 'quirk_antenna']) { const n = rb.node.getObjectByName(nm); if (n) { boxes[nm] = boxOf(n, /^garden/); if (nm !== 'lamp') clouds[nm] = cloudOf(n); } } if (S.tank) boxes.tank = boxOf(S.tank.host, /^garden_box_seeds$/);
    W.host.traverse(m => { if (m.isMesh && /^garden_boom_(post|rest|saddle)$/.test(m.name)) boxes[m.name.slice(12)] = boxOf(m, /^$/); });
    const near = {}; for (const k in clouds) near[k] = 1e9;
    const D = K.DM, foot = D.mount ? par.worldToLocal(K.lw(rb.node, D.mount[0], D.mount[1], D.mount[2])) : null, hits = { foot: 0, other: 0 }, gaps = { deck: 1e9, foot: 1e9, other: 1e9 }; for (const k in boxes) { hits[k] = 0; gaps[k] = 1e9; }
    for (let s = 0; s <= 10; s++) for (const w of W.sides) { const P = local(w, s / 10); for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]); gaps.deck = Math.min(gaps.deck, v.y - .26); if (v.x * w.sx < .02) hits.other++; gaps.other = Math.min(gaps.other, v.x * w.sx);
          for (const k in boxes) { const d = boxes[k].distanceToPoint(v); if (d <= 0) hits[k]++; gaps[k] = Math.min(gaps[k], d); if (d < .03 && clouds[k] && s > 0) { const Q = clouds[k]; let m = near[k]; for (let j = 0; j < Q.length; j += 3) { const dd = hyp(Q[j] - v.x, Q[j + 1] - v.y, Q[j + 2] - v.z); if (dd < m) m = dd; } near[k] = m; } }
          if (foot) { const d = hyp(v.x - foot.x, v.z - foot.z) - .14 / rb.k; if (v.y > foot.y - .13 / rb.k && v.y < foot.y + .07 / rb.k) { if (d < 0) hits.foot++; gaps.foot = Math.min(gaps.foot, d); } } } }
    for (const k in gaps) gaps[k] = +(gaps[k] * rb.k).toFixed(3); for (const k in near) near[k] = near[k] > 1e8 ? null : +(near[k] * rb.k).toFixed(3); out.hits = hits; out.gaps = gaps; out.near = near;
    /* hidden when shut */
    for (const w of W.sides) { poseWing(w, 0); w.liner.visible = false; w.sh.updateMatrixWorld(true); w.liner.updateMatrixWorld(true); } const up = new T.Vector3(0, 1, 0).applyQuaternion(par.getWorldQuaternion(new T.Quaternion())).normalize(), ray = new T.Raycaster(), liners = W.sides.map(w => w.sh), hid = {}; toolsFrame();
    const test = (name, mesh) => { mesh.updateMatrixWorld(true); const pa = mesh.geometry.attributes.position; let n = 0, bad = 0; const worst = []; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld); if (name === 'tray' && Math.abs(par.worldToLocal(v.clone()).x) < .062) continue; n++; ray.set(v, up); ray.far = 3; if (!ray.intersectObjects(liners, false).some(h => h.object === W.sides[0].sh || h.object === W.sides[1].sh)) { bad++; { const q = par.worldToLocal(v.clone()).toArray().map(x => +x.toFixed(2)); if (worst.length < 40 && !worst.some(o => o.join() === q.join())) worst.push(q); } } } hid[name] = { n, out: bad, at: worst }; };
    const held = M.toolOf(G), sides0 = liners.map(m => m.material.side); liners.forEach(m => { m.material.side = T.DoubleSide; });   /* the ray meets a case from below: count either face of it */
    for (const id of M.TOOLS) if (id !== held) test(id, S.tools[id]); W.host.traverse(m => { if (m.isMesh && m.name === 'garden_toolbox_tray') test('tray', m); }); liners.forEach((m, i) => { m.material.side = sides0[i]; }); out.hidden = hid;
    /* seen from outside, as the screen draws it: lines of sight from above and from four sides, each to the middle of a face of a shut case. The first thing such a line meets must be a case
       (or its hinge arm, the boom or its post): not the lining, a tool, the tray or the model's small arm */
    { const seen = { lines: 0, lining: 0, tool: 0, tray: 0, smallArm: 0 }, shown = m => { for (let q = m; q; q = q.parent) if (!q.visible) return false; return true; }, ms = [], pq = par.getWorldQuaternion(new T.Quaternion()), A = new T.Vector3(), B = new T.Vector3(), Cc = new T.Vector3(), nn = new T.Vector3(), mid = new T.Vector3();
      rb.node.traverse(m => { if (m.isMesh && shown(m)) ms.push(m); }); for (const id of M.TOOLS) if (id !== held && S.tools[id].visible) S.tools[id].traverse(m => { if (m.isMesh) ms.push(m); });
      const kind = m => { for (let q = m; q; q = q.parent) { if (q.name === 'garden_wing_liner') return 'lining'; if (/^garden_tool_/.test(q.name)) return 'tool'; if (q.name === 'garden_toolbox_tray') return 'tray'; if (q.name === 'arm_base') return 'smallArm'; } return null; };
      for (const dl of [[0, -1, 0], [.7, -.7, 0], [-.7, -.7, 0], [0, -.7, .7], [0, -.7, -.7], [.9, -.3, 0], [-.9, -.3, 0], [0, -.3, -.9]]) { const dir = new T.Vector3(dl[0], dl[1], dl[2]).normalize().applyQuaternion(pq);
        for (const w of W.sides) { const g = w.sh.geometry, pa = g.attributes.position, ix = g.index, n = ix ? ix.count : pa.count; for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(pa, ix ? ix.getX(i) : i).applyMatrix4(w.sh.matrixWorld); B.fromBufferAttribute(pa, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(w.sh.matrixWorld); Cc.fromBufferAttribute(pa, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(w.sh.matrixWorld);
            nn.copy(B).sub(A).cross(mid.copy(Cc).sub(A)); if (nn.dot(dir) >= 0) continue; mid.copy(A).add(B).add(Cc).multiplyScalar(1 / 3); ray.set(mid.clone().addScaledVector(dir, -4), dir); ray.far = 4.002; const h = ray.intersectObjects(ms, false)[0]; seen.lines++; const kd = h && kind(h.object); if (kd) seen[kd]++; } } }
      out.seen = seen; } }
  wingsFrame(); toolsFrame(); return out;
}

/* ---------------------------------------------------------------- the robot: lent by the camp, seated where the model says ---------------------------------------------------------------- */
const simOf = (sim, kind) => { const i = sim.robots.findIndex(r => r.kind === kind); return i < 0 ? null : { i, r: sim.robots[i] }; };
function lend(sr) { sr.tsun = false; sr.state = 'task'; sr.timer = 0; sr.since = 0; sr.tmove = false; sr.twork = false; sr.tstall = false; sr.treturn = false; sr.path = null; sr.why = null; sr.at = 'at the garden plot'; }
const wanted = () => !!(G && G.bot && (G.phase === 'working' || (G.phase === 'tending' && (!S.released || G.tasks.length > 0))));
function robotTick(sim, dt) {
  const b = G.bot; if (!b || !wanted()) return; const q = simOf(sim, b.kind), rb = K.RB[b.kind];
  if (!q || !rb || rb.gone) { S.gone += dt; if (S.gone > .6 && G.phase !== 'stopped') { M.lose(G); S.tierEvents.push('lost ' + b.id); } return; } S.gone = 0; if (!rb.node) return; rb.ri = q.i; const sr = q.r;
  if (!b.here) { if (sr.state !== 'task' && !sr.load && !sr.fault && !sr.off) { lend(sr); M.arrive(G, sr.x, sr.z, sr.yaw); rb.x = sr.x; rb.z = sr.z; rb.yaw = sr.yaw; S.released = false; } return; }
  if (sr.state !== 'task') { lend(sr); S.relent++; }
}
function seatBot(sim) {
  const b = G.bot; if (!b || !b.here) return; const rb = K.RB[b.kind]; if (!rb || !rb.node || rb.gone) return; const q = simOf(sim, b.kind); if (!q || q.r.state !== 'task') return; rb.ri = q.i;
  rb.x = b.x; rb.z = b.z; rb.yaw = b.yaw; K.seat(rb, sim); const sr = q.r; sr.tmove = !!b.moving; sr.twork = !!b.working && b.st !== 'tool'; sr.tstall = false;   /* (during a tool change the collector's own small arm stays folded in the slot between the cases) */ sr.why = null; sr.at = 'at the garden plot';
}
function release(sim) { if (S.released || !G.bot) return; S.released = true; const q = simOf(sim, G.bot.kind); if (q && q.r.state === 'task') { q.r.treturn = true; q.r.tmove = false; q.r.twork = false; } G.bot.here = false; G.bot.onLane = false; G.bot.legs = []; }

/* ---------------------------------------------------------------- the two hooks road.js calls ---------------------------------------------------------------- */
/* one step of at most 1/30 s (road.js cuts a long frame into such steps) */
function tick(dt, sim) {
  if (!S.ready || !G) return; S.sim = sim; S.t += dt; if (S.refuseT > 0) { S.refuseT -= dt; if (S.refuseT <= 0) S.refuse = null; }
  if (G.phase === 'working' || G.phase === 'tending') {
    robotTick(sim, dt); if (G.phase === 'stopped') return; armReport(); M.step(G, dt);
    if (G.bot) { buildTank(); buildWings(); ensureArm(); seatBot(sim); armTick(dt); swapWatch(); }
    for (; S.logSeen < G.log.length; S.logSeen++) { const e = G.log[S.logSeen]; if (e.type === 'sow') S.seedFall[e.row * C.N + e.i] = 0; }
    /* when everything is grown the collector goes back to the camp's work; it is called again on a morning the rows have dried */
    if (G.phase === 'tending' && M.allGrown(G) && !G.tasks.length && !G.ff && G.bot.here) { S.restT += dt; if (S.restT > 6) release(sim); } else S.restT = 0;
    S.saveT += dt; if (S.saveT > 3) { S.saveT = 0; save(); }
  }
}
function approve() {
  S.taps++; if (!G || G.phase !== 'suggested') return null; const sim = S.sim; if (!sim) return null;
  const seen = {}, robots = []; sim.robots.forEach(r => { if (seen[r.kind] || !RM.kindOf(r.kind) || !K.RB[r.kind]) return; seen[r.kind] = 1; robots.push({ id: r.kind, kind: r.kind, able: !r.fault && !r.off, x: r.x, z: r.z, yaw: r.yaw }); });
  const r = M.approve(G, robots); S.approveRes = r; if (!r.ok) { S.refuse = 'Not yet: ' + r.text + '.'; S.refuseT = 6; return r; }
  save(); look(true); return r;
}
function nextMorning() { S.taps++; if (!G) return null; const r = M.skipToMorning(G); S.skipRes = r; if (!r.ok) { S.refuse = 'Not yet: ' + r.text + '.'; S.refuseT = 4; } else look(true); return r; }
function clearPlot() { S.taps++; S.cleared = true; try { localStorage.removeItem(SKEY); } catch (e) { /* no storage */ } try { location.reload(); } catch (e) { /* no page */ } }
/* turn the game's own camera to the plot: from the rows' side, so the rows are in front and the robot works behind them */
function look(auto, fix) {
  const g = gift(); if (!g || !g.focus || !G) return false; const c = M.at(G.plot, C.LEN / 2, 1), th = G.plot.yaw + PI / 2 + .55, d = 17;
  const x = c.x + (S.lookOff ? S.lookOff.x : 0), z = c.z + (S.lookOff ? S.lookOff.z : 0);
  try { if (g.own) g.own('garden look'); g.focus(x, z, d, th, .8); } catch (e) { ERR('focus', e); return false; } if (!auto) S.looks++; S.focusN++; if (!fix) { S.lookFix = performance.now() + 900; S.lookLast = null; S.lookWait = 0; } return true;
}
/* the ground under a point of the screen: a ray from the camera, marched down to the terrain (as road_lay.js does for its stakes) */
function groundUnder(px, py) {
  const c = S.cam3; if (!c) return null; const o = new T.Vector3().setFromMatrixPosition(c.matrixWorld), d = new T.Vector3(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1, .5).unproject(c).sub(o).normalize();
  let t0 = 0, t1 = -1; for (let t = .5; t < 600; t += .5) { if (o.y + d.y * t <= H(o.x + d.x * t, o.z + d.z * t)) { t1 = t; break; } t0 = t; } if (t1 < 0) return null;
  for (let k = 0; k < 14; k++) { const t = (t0 + t1) / 2; if (o.y + d.y * t <= H(o.x + d.x * t, o.z + d.z * t)) t1 = t; else t0 = t; } return { x: o.x + d.x * t1, z: o.z + d.z * t1 };
}
/* when the camera has settled after a look, the middle of the work is put in the middle of the free part of the screen (above the panel, below the day strip): one correction */
function lookSettle() {
  if (!S.lookFix) return; const now = performance.now(), c = M.at(G.plot, C.LEN / 2, 1); if (now < S.lookFix) return;
  /* settled = the plot has stopped moving on the screen (a slow device glides for longer) */
  const v = S.cam3 ? new T.Vector3(c.x, H(c.x, c.z), c.z).project(S.cam3) : null; if (!v) return; const px = v.x * innerWidth / 2, py = v.y * innerHeight / 2, L0 = S.lookLast; S.lookLast = { x: px, y: py }; S.lookFix = now + 450; S.lookWait = (S.lookWait || 0) + 1;
  if ((!L0 || hyp(px - L0.x, py - L0.y) > 2.5) && S.lookWait < 40) return; S.lookFix = 0; S.lookLast = null; S.lookWait = 0; const top = 110, bot = S.ui && S.ui.p.style.display !== 'none' ? S.ui.p.getBoundingClientRect().top : innerHeight - 80, w = groundUnder(innerWidth / 2, (top + bot) / 2 + 20); if (!w) return;
  const ex = c.x - w.x, ez = c.z - w.z; if (hyp(ex, ez) < .35 || hyp(ex, ez) > 14) return; S.lookOff = { x: (S.lookOff ? S.lookOff.x : 0) + ex, z: (S.lookOff ? S.lookOff.z : 0) + ez }; look(true, true); S.lookFixes = (S.lookFixes || 0) + 1;
}

/* ---------------------------------------------------------------- the page's words and buttons ---------------------------------------------------------------- */
function buildUi() {
  const st = document.createElement('style'); st.textContent =
    '#gp-panel{position:fixed;left:10px;right:10px;bottom:74px;z-index:12;margin:0 auto;max-width:600px;padding:10px 14px 12px;border-radius:14px;background:rgba(244,238,222,.96);color:#2b2620;font:700 16px/1.3 Georgia,serif;box-shadow:0 2px 10px rgba(0,0,0,.3);touch-action:manipulation}' +
    '#gp-say{min-height:21px}#gp-say.bad{color:#9a2d16}.gp-count{font-weight:400;font-size:14px;margin-top:3px;color:#4a4238}' +
    '#gp-row{display:flex;gap:10px;margin-top:9px}#gp-row button{flex:1;min-height:50px;border-radius:25px;border:2px solid #2b2620;font:700 17px Georgia,serif;background:#f4eede;color:#2b2620;padding:0 12px;cursor:pointer;touch-action:manipulation}' +
    '#gp-row #gp-go{background:#2f7d3a;border-color:#1f5a28;color:#fff;flex:1.7}#gp-row button:active{transform:scale(.97)}#gp-row #gp-clear{flex:1}';
  document.documentElement.appendChild(st);
  const p = document.createElement('div'); p.id = 'gp-panel'; p.innerHTML = '<div id="gp-say"></div><div id="gp-seed" class="gp-count"></div><div id="gp-water" class="gp-count"></div><div id="gp-row"><button id="gp-go" type="button">Plant this plot</button><button id="gp-look" type="button">Look at the plot</button><button id="gp-clear" type="button">Clear the plot</button></div>'; document.body.appendChild(p);
  S.ui = { p, say: p.querySelector('#gp-say'), seed: p.querySelector('#gp-seed'), water: p.querySelector('#gp-water'), go: p.querySelector('#gp-go'), look: p.querySelector('#gp-look'), clear: p.querySelector('#gp-clear'), text: '', seedText: '', waterText: '', goText: '' };
  const stop = e => { e.stopPropagation(); }; for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click']) p.addEventListener(ev, stop);
  window.addEventListener('pointerdown', e => { if (e.target && e.target.tagName === 'CANVAS') S.autoDone = true; }, true);
  S.ui.go.addEventListener('click', () => { S.autoDone = true; if (G.phase === 'suggested') approve(); else nextMorning(); }); S.ui.look.addEventListener('click', () => look()); S.ui.clear.addEventListener('click', () => clearPlot());
}
/* which big button is offered now: one at a time, or none while the robot works */
function goMode() { if (!G) return null; if (G.phase === 'suggested') return 'plant'; if (G.phase === 'tending' && !G.ff && !G.tasks.length && G.bot && (G.bot.here ? G.bot.onLane : S.released)) return 'morning'; return null; }
/* once a drawn frame */
function frame(dt, cam3, sim) {
  try {
    S.cam3 = cam3 || S.cam3; S.sim = sim; if (root.LI_DEVSTART) root.LI_DEVSTART.mendCrew(sim);
    if (S.failed && !S.ready) return; if (!S.ready) { const k = KIT(); if (!k || !root.__road || !root.__road.ready() || !k.RB.family || !gift() || !li() || !li().ready) return; try { setup(sim); } catch (e) { S.failed = 'set-up: ' + e.message; ERR('setup', e); } if (!S.ready) return; }
    if (S.grp && S.grp.parent !== K.world()) K.world().add(S.grp);
    const rb = G.bot && K.RB[G.bot.kind]; if (rb && rb.node && S.lastNode && S.lastNode !== rb.node) S.tierEvents.push('new node ' + G.bot.kind); if (rb && rb.node) S.lastNode = rb.node; if (G.bot) { buildTank(); buildWings(); boomFollow(); wingsFrame(); toolsFrame(); }
    rowStakes(); updateSoil(); plantsFrame(dt); onRobotFrame(); sprayFrame();
    const ui = S.ui, card = (() => { try { return !!gift().card(); } catch (e) { return false; } })(); ui.p.style.display = card ? 'none' : '';
    /* the camera turns to the suggested plot once, when the page has settled and no card is in the way (the player may turn it away again) */
    if (!card && !S.autoDone && Q0.get('gardencam') !== '0') { const now = performance.now(); S.lookT = S.lookT || now;
      if (now - S.lookT > (S.autoLook ? 1500 : 900) && !S.lookFix) { S.lookT = now; const c = M.at(G.plot, C.LEN / 2, 1), v = S.cam3 ? new T.Vector3(c.x, H(c.x, c.z), c.z).project(S.cam3) : null, r = ui.p.getBoundingClientRect();
        /* the page's own opening camera may still be moving: the look is asked again until the plot really is in the free part of the screen (a touch on the island ends it: the camera is the player's) */
        const seen = v && v.z < 1 && Math.abs(v.x) * innerWidth / 2 < 150 && Math.abs((-v.y * .5 + .5) * innerHeight - (110 + r.top) / 2 - 20) < 130;
        if (seen && S.autoLook) S.autoDone = true; else if (S.autoLook >= 14) S.autoDone = true; else if (look(true)) S.autoLook++; } }
    lookSettle();
    const say = S.failed ? 'No plot yet: ' + S.failed + '.' : S.refuse || M.say(G); if (say !== ui.text) { ui.text = say; ui.say.textContent = say; ui.say.className = S.refuse ? 'bad' : ''; }
    const sl = M.seedLine(G), wl = M.waterLine(G); if (sl !== ui.seedText) { ui.seedText = sl; ui.seed.textContent = sl; } if (wl !== ui.waterText) { ui.waterText = wl; ui.water.textContent = wl; }
    const mode = S.failed ? null : goMode(), gt = mode === 'plant' ? 'Plant this plot' : mode === 'morning' ? 'Next morning' : ''; if (gt !== ui.goText) { ui.goText = gt; if (gt) ui.go.textContent = gt; } ui.go.style.display = mode ? '' : 'none';
    ui.clear.style.display = G.phase === 'stopped' || (G.phase === 'tending' && (M.allGrown(G) || S.restored) && mode === 'morning') ? '' : 'none';   /* (a plot that came back from an earlier visit can always be cleared) */
  } catch (e) { ERR('frame', e); }
}
root.LI_GARDEN.tick = tick; root.LI_GARDEN.frame = frame;
/* crew.js asks: does the garden want camp robot i? (a wanted robot finishes what it holds and is given over, as for the road) */
root.LI_GARDEN.wants = i => { try { if (!wanted() || !S.sim) return false; const r = S.sim.robots[i]; return !!(r && r.kind === G.bot.kind && S.sim.robots.findIndex(x => x.kind === r.kind) === i); } catch (e) { return false; } };

/* ---------------------------------------------------------------- for the page test and the captures ---------------------------------------------------------------- */
const inScene = o => { for (let p = o; p; p = p.parent) if (p === K.scene()) return true; return false; };
root.__garden = {
  ready: () => S.ready, failed: () => S.failed, findInfo: () => S.findInfo, errs: () => S.errs.slice().concat(root.__road ? root.__road.errs() : []), M, model: () => G, phase: () => G && G.phase, say: () => S.ui && S.ui.text, seedLine: () => S.ui && S.ui.seedText, waterLine: () => S.ui && S.ui.waterText,
  seeds: () => G && M.seeds(G), water: () => G && M.water(G), audit: () => G && M.audit(G), progress: () => G && M.progress(G), plot: () => G && Object.assign({ corners: M.corners(G.plot), centre: M.at(G.plot, C.LEN / 2, (C.ROW_U[0] + C.ROW_U[1]) / 2) }, G.plot), mode: () => goMode(),
  restored: () => S.restored, badSave: () => S.badSave || null, saves: () => S.saves, key: SKEY, taps: () => S.taps, tier: () => S.tierEvents.slice(), rebuilds: () => S.rebuilds, relent: () => S.relent, released: () => S.released,
  soil: () => S.soil ? Object.assign({ inScene: inScene(S.soil) }, S.soilInfo) : null, plants: () => ({ stages: (S.plantInfo || []).slice(), drawn: S.plants.filter(p => p && p.mesh && inScene(p.mesh)).length, scale: S.plants.map(p => p && p.mesh ? +p.sc.toFixed(3) : 0) }),
  spray: () => S.sprayN, stakes: () => ({ corners: !!S.corners && inScene(S.corners), rows: !!S.rowMesh && inScene(S.rowMesh), key: S.rowKey }),
  bot: () => { if (!G || !G.bot) return null; const b = G.bot, rb = K.RB[b.kind], q = S.sim && simOf(S.sim, b.kind); return { st: b.st, here: b.here, onLane: b.onLane, x: b.x, z: b.z, yaw: b.yaw, moving: b.moving, working: b.working, spraying: b.spraying, toolDown: b.toolDown, tool: M.toolOf(G), node: rb && rb.node ? { x: rb.B.x, z: rb.B.z, inScene: inScene(rb.node) } : null, sim: q ? { i: q.i, state: q.r.state, x: q.r.x, z: q.r.z, fault: q.r.fault || null } : null }; },
  tank: () => { if (!S.tank) return null; let under = false; const rb = K.RB[G.bot.kind]; for (let p = S.tank.host; p; p = p.parent) if (rb && p === rb.node) under = true; return { underRobot: under, inScene: inScene(S.tank.host), gauge: S.tank.gauge.scale.y, boxSeeds: { corn: S.tank.seeds.corn.count, flower: S.tank.seeds.flower.count } }; },
  arm: () => { const D = K.DM; return D.boom ? { fold: D.f, shown: D.tool.visible, wrist: D.wrist.toArray(), tool: M.TOOLS.filter(id => S.tools && S.tools[id].visible && M.toolOf(G) === id && S.tools[id].position.distanceTo(BW(D.wrist)) < .01), hose: S.hose ? S.hose.filter(m => m.visible).length : 0, inScene: inScene(D.boom) } : null; },
  project: (x, z, up) => { const c = S.cam3; if (!c) return null; const v = new T.Vector3(x, H(x, z) + (up || 0), z).project(c); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, front: v.z < 1 }; },
  node: () => G && G.bot && K.RB[G.bot.kind] ? K.RB[G.bot.kind].node : null,
  wings: full => wingInfo(full), toolbox: () => S.tools && S.wing ? M.TOOLS.filter(id => S.tools[id].visible && M.toolOf(G) !== id) : [], tools: () => S.tools ? M.TOOLS.map(id => ({ id, where: M.whereIs(G, id), visible: S.tools[id].visible, inScene: inScene(S.tools[id]), at: S.tools[id].position.toArray() })) : [], WING, CRADLE, watch: on => { S.wingWatch = !!on; },
  approve: () => approve(), nextMorning: () => nextMorning(), look: () => look(), lookInfo: () => ({ looks: S.looks, focusN: S.focusN, auto: S.autoLook, autoDone: !!S.autoDone, fixing: !!S.lookFix }), save: () => { save(); return S.saves; },
  /* run the work on by n steps of dt with no drawing between (the same small steps a frame is cut into) */
  step: (dt, n) => { const sim = root.__li.campstart.rt().sim(); for (let i = 0; i < n; i++) K.tick(dt, sim); return G.phase; },
  runTo: (f, max) => { const sim = root.__li.campstart.rt().sim(); let t = 0; for (; t < (max || 600) && !f(G); t += 1 / 30) K.tick(1 / 30, sim); return t; }
};
})(typeof window !== 'undefined' ? window : globalThis);
