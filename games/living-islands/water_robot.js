/* Living Islands: THE WATER ROBOT (islands_look.html?game=gift&water=1; GIFT_MASTER_PLAN.md, "The water robot STAYS"). Loaded only with &water=1 (and the camp start); no flag = this file is not fetched.
   A twin-hull pontoon carried by two counter-rotating ARCHIMEDES SCREWS (atlas Sheet 02 no. 6), not paddle wheels. The hulls float it; the screws are the drive, in water and on sand and mud.
   Classic script that also runs under node (module.exports), so the drive maths and the job are tested without a browser (tests/water-robot-test.js).
   PART 1 (pure): the screw drive (pitch x turns = distance; opposite hands, so opposite rotation going straight; a difference between the two steers; no motion = no turn; non-finite input refused),
   the helix of a blade, and the job: fetch a piece that floats in the shallows off a shore work site whose pile a land robot has taken, carry it in the bow scoop to the shore line and tip it out at the site.
   That is the camp's own litter slot coming back (camp_start.js sim.litter[i]), so the land robots take over with their own collect and carry routine: no new stock, no new economy.
   PART 2 (THREE): the model from simple parts in the page's own props material, the float pieces, and the placing: grounded on its screws on sand, afloat (lower, bobbing on the page's wave height) in water. */
(function (root) {
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const fin = Number.isFinite;

/* ================= PART 1: pure ================= */
const E = 1.6;                              /* the page scale of a 1 m machine (camp_start.js E_ROBOT) */
/* model units (metres of the machine). hand: +1 a right-hand helix, -1 a left-hand one. The model's +x side is its left (port) side: the front is +z, up is +y. */
const MODEL = { pitch: .25, turns: 4, track: .36, rDrum: .078, rBlade: .135, len: 1.0, axisY: .135, hand: { left: -1, right: 1 }, waterline: .215, reach: .92 };
const DRIVE = { pitch: MODEL.pitch * E, track: MODEL.track * E, hand: MODEL.hand, vWater: .8, vSand: .45, wMax: .9 };   /* page metres, page m/s, rad/s */
/* The rotation (radians, about the forward axis) of each screw for a step of the machine: ds metres forward (negative = astern) and dyaw radians of turn (positive = toward the left side).
   Each screw rolls its own side's distance without slip: one turn moves that side one pitch. A helix of hand h turned by an angle a moves its thread h*a*pitch/TAU forward, and the thread must stand
   still on the ground, so a = -h * TAU * s / pitch. Opposite hands give opposite rotation for the same distance. null when an input is not a finite number. */
function screwStep(ds, dyaw, d) {
  d = d || DRIVE;
  if (!fin(ds) || !fin(dyaw) || !d || !fin(d.pitch) || !fin(d.track) || !(d.pitch > 0) || !d.hand) return null;
  const sL = ds - dyaw * d.track / 2, sR = ds + dyaw * d.track / 2;
  return { left: -d.hand.left * TAU * sL / d.pitch || 0, right: -d.hand.right * TAU * sR / d.pitch || 0, sL, sR };
}
/* turns per second of each screw at a forward speed v (m/s) and a turn rate w (rad/s) */
function screwRates(v, w, d) { const s = screwStep(v, w, d); return s ? { left: s.left / TAU, right: s.right / TAU } : null; }
/* the centre line of a blade: n points per turn; angle = hand * TAU * z / pitch */
function helix(hand, pitch, turns, n, r) { const out = []; if (!fin(pitch) || !(pitch > 0) || !fin(turns) || !(n > 0)) return out; const N = Math.round(turns * n);
  for (let i = 0; i <= N; i++) { const z = i / n * pitch, a = hand * TAU * z / pitch; out.push([r * Math.cos(a), r * Math.sin(a), z]); } return out; }
/* measured from points: the hand (+1 or -1) and the number of turns */
function helixMeasure(pts) { let tot = 0; for (let i = 1; i < pts.length; i++) tot += wrap(Math.atan2(pts[i][1], pts[i][0]) - Math.atan2(pts[i - 1][1], pts[i - 1][0])) * Math.sign(pts[i][2] - pts[i - 1][2] || 1); return { hand: Math.sign(tot), turns: Math.abs(tot) / TAU }; }
/* one step of the machine toward a target { x, z, r (arrive within), rev (drive astern) }. It pivots on the spot when the heading is far off, else drives and steers. The screws turn by exactly what the
   step moved. Returns { ok, arrived, ds, dyaw }; ok false (and nothing changed) when an input is not finite. */
function driveStep(b, tg, dt, vmax, d) {
  d = d || DRIVE;
  if (!b || !tg || !fin(dt) || !(dt > 0) || !fin(tg.x) || !fin(tg.z) || !fin(vmax) || !fin(b.x) || !fin(b.z) || !fin(b.yaw)) return { ok: false, arrived: false, ds: 0, dyaw: 0 };
  const dx = tg.x - b.x, dz = tg.z - b.z, dist = Math.hypot(dx, dz), rad = tg.r || .3;
  if (dist <= rad) { b.v = 0; b.w = 0; return { ok: true, arrived: true, ds: 0, dyaw: 0 }; }
  const rev = !!tg.rev, e = wrap((rev ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz)) - b.yaw);
  const dyaw = clamp(e, -d.wMax * dt, d.wMax * dt);
  const ds = (Math.abs(e) > .45 ? 0 : Math.min(vmax * Math.cos(e) * dt, dist - rad + .02)) * (rev ? -1 : 1);
  return move(b, ds, dyaw, dt, d);
}
function move(b, ds, dyaw, dt, d) {
  const s = screwStep(ds, dyaw, d || DRIVE); if (!s) return { ok: false, arrived: false, ds: 0, dyaw: 0 };
  b.yaw = wrap(b.yaw + dyaw); b.x += Math.sin(b.yaw) * ds; b.z += Math.cos(b.yaw) * ds;
  b.aL += s.left; b.aR += s.right; b.odo += ds; b.path += Math.abs(ds); b.v = ds / dt; b.w = dyaw / dt;
  return { ok: true, arrived: false, ds, dyaw };
}

/* ---------- the job ---------- */
const WS = { REST: 'rest', OUT: 'out', GATHER: 'gather', CARRY: 'carry', DROP: 'drop', HOME: 'home' };
const JOB = { depth: .45, reach: MODEL.reach * E, gatherT: 5.2, dropT: 3.8, scoopUp: -.5, scoopDown: .78, scoopTip: .7, clear: 1.1, slope: .55, landMax: 2.2, rayMax: 34 };
/* from a point on the shore, the way to the sea (down the slope) and the first place along it deep enough to float in */
function seaRay(H, x, z, y, tide, yawHint) {
  const e = 1.5; let gx = H(x + e, z) - H(x - e, z), gz = H(x, z + e) - H(x, z - e), L = Math.hypot(gx, gz);
  if (!(L > 1e-4)) { gx = -Math.sin(yawHint || 0); gz = -Math.cos(yawHint || 0); L = 1; }
  const ux = -gx / L, uz = -gz / L;
  for (let s = 1.5; s <= JOB.rayMax; s += .25) { const h = H(x + ux * s, z + uz * s); if (h > y + .9) return null; if (h < tide - JOB.depth) { const f = s + 1; return { ux, uz, s: f, x: x + ux * f, z: z + uz * f }; } }
  return null;
}
function clearSeg(ws, a, b) {
  const pl = ws.sim.pl, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .75)), H = ws.H;
  for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n;
    if (H(x, z) > ws.sim.env.tide + JOB.landMax) return false;
    for (const p of (pl.pieces || [])) if (Math.hypot(x - p.cx, z - p.cz) < p.fr + JOB.clear) return false;
    if (ws.rectDist && pl.yard && ws.rectDist(pl.yard, x, z) < JOB.clear) return false; }
  return true;
}
/* opt: { H(x, z), rectDist (camp_start.js), x, z, yaw (a start pose, else the berth) } */
function jobCreate(sim, opt) {
  const ws = { sim, H: opt.H, rectDist: opt.rectDist || null, state: WS.REST, timer: 4, siteI: -1, load: null, held: -1, delivered: 0, trips: 0, scoop: JOB.scoopUp, queue: [], afloat: false, moving: false, log: [],
    b: { x: 0, z: 0, yaw: 0, aL: 0, aR: 0, odo: 0, path: 0, v: 0, w: 0 }, berth: null, land: null };
  /* the berth: on the sand beside the shore work site nearest the yard that has sea in front of it, clear of the kit pieces */
  const a = sim.YP.apron, order = sim.pl.work.map((w, i) => i).sort((p, q) => Math.hypot(sim.pl.work[p].x - a.x, sim.pl.work[p].z - a.z) - Math.hypot(sim.pl.work[q].x - a.x, sim.pl.work[q].z - a.z));
  for (const i of order) { const w = sim.pl.work[i], ray = seaRay(ws.H, w.x, w.z, w.y, 0, w.yaw); if (!ray) continue;
    for (const side of [2.6, -2.6, 4.2, -4.2]) { const x = w.x - ray.uz * side + ray.ux * 1.2, z = w.z + ray.ux * side + ray.uz * 1.2, r2 = seaRay(ws.H, x, z, ws.H(x, z), 0, w.yaw);
      if (!r2 || ws.H(x, z) < .15 || !clearSeg(ws, { x, z }, r2)) continue; ws.berth = { x, z, y: ws.H(x, z), yaw: Math.atan2(-r2.ux, -r2.uz), i }; break; }
    if (ws.berth) break; }
  if (!ws.berth) { const w = sim.pl.work[0] || { x: a.x, z: a.z, yaw: 0 }; ws.berth = { x: w.x, z: w.z, y: ws.H(w.x, w.z), yaw: w.yaw || 0, i: -1, none: true }; }
  ws.b.x = fin(opt.x) ? opt.x : ws.berth.x; ws.b.z = fin(opt.z) ? opt.z : ws.berth.z; ws.b.yaw = fin(opt.yaw) ? opt.yaw : ws.berth.yaw; ws.land = { x: ws.b.x, z: ws.b.z, y: ws.H(ws.b.x, ws.b.z) };
  return ws;
}
/* where the piece of site i floats now (null: no water in front of it at this tide) */
function floatOf(ws, i) { const w = ws.sim.pl.work[i]; return w ? seaRay(ws.H, w.x, w.z, w.y, ws.sim.env.tide, w.yaw) : null; }
function floating(ws, i) { const l = ws.sim.litter[i], w = ws.sim.pl.work[i]; return !!(l && w && l.taken && !w.dead && l.back < 1e8 && ws.held !== i); }
/* the way off the land: astern down the beach to the first water (so it leaves by the line it came in on) */
function seaward(ws) { const L = ws.land; if (!L) return null; const r = seaRay(ws.H, L.x, L.z, Math.max(L.y, ws.sim.env.tide), ws.sim.env.tide, ws.b.yaw + Math.PI); return r ? { x: r.x, z: r.z, r: .5, rev: true } : null; }
function pick(ws) {
  const sim = ws.sim, tide = sim.env.tide; let best = -1, bd = 1e9, bq = null;
  const off = ws.land ? seaward(ws) : null; if (ws.land && !off) return false;
  const from = off || ws.b;
  for (let i = 0; i < sim.pl.work.length; i++) { const w = sim.pl.work[i]; if (!floating(ws, i) || !(w.y > tide + .3)) continue;
    const f = floatOf(ws, i); if (!f) continue; const drop = { x: w.x + f.ux * JOB.reach, z: w.z + f.uz * JOB.reach };
    if (!clearSeg(ws, from, f) || !clearSeg(ws, f, drop)) continue;
    const d = Math.hypot(f.x - from.x, f.z - from.z); if (d < bd) { bd = d; best = i; bq = { f, drop }; } }
  if (best < 0) return false;
  ws.siteI = best; ws.fl = { x: bq.f.x, z: bq.f.z }; ws.drop = { x: bq.drop.x, z: bq.drop.z, r: .25 }; ws.queue = (off ? [off] : []).concat([{ x: bq.f.x, z: bq.f.z, r: JOB.reach }]); ws.state = WS.OUT; ws.since = 0; return true;
}
function goHome(ws) { const off = ws.land ? seaward(ws) : null, B = ws.berth, r = seaRay(ws.H, B.x, B.z, Math.max(B.y, ws.sim.env.tide), ws.sim.env.tide, B.yaw + Math.PI);
  if (ws.land && Math.hypot(ws.b.x - B.x, ws.b.z - B.z) < .6) { ws.state = WS.REST; ws.timer = 4; return; }
  ws.queue = (off ? [off] : []).concat(r ? [{ x: r.x, z: r.z, r: .6 }] : [], [{ x: B.x, z: B.z, r: .3 }]); ws.state = WS.HOME; ws.since = 0; }
function note(ws, what) { ws.log.push({ t: ws.sim.t, what, i: ws.siteI }); if (ws.log.length > 60) ws.log.shift(); }
function jobStep(ws, dt) {
  if (!fin(dt) || !(dt > 0)) return ws;
  const sim = ws.sim, env = sim.env, b = ws.b, shelter = !!(env.night || env.rain);
  const h = ws.H(b.x, b.z); ws.afloat = h < env.tide - MODEL.waterline * E + .02; ws.moving = false; b.v = 0; b.w = 0; ws.since = (ws.since || 0) + dt;
  const run = () => { const tg = ws.queue[0]; if (!tg) return true; const r = driveStep(b, tg, dt, ws.afloat ? DRIVE.vWater : DRIVE.vSand); ws.moving = !r.arrived && (r.ds !== 0 || r.dyaw !== 0); if (r.arrived || !r.ok) { ws.queue.shift(); if (ws.land && tg.rev) ws.land = null; } return !ws.queue.length; };
  switch (ws.state) {
    case WS.REST: ws.scoop = JOB.scoopUp; ws.timer -= dt; if (ws.timer <= 0) { if (shelter || ws.berth.none || !pick(ws)) ws.timer = 3; else note(ws, 'out'); } break;
    case WS.OUT: { const l = sim.litter[ws.siteI];
      if (!floating(ws, ws.siteI)) { note(ws, 'washed in before it got there'); if (shelter || !pick(ws)) goHome(ws); break; }   /* the tide brought it in first (the camp's own timer) */
      if (run()) { ws.state = WS.GATHER; ws.timer = 0; } void l; break; }
    case WS.GATHER: { const t = (ws.timer += dt), f = ws.fl;
      if (ws.held < 0 && !floating(ws, ws.siteI)) { ws.scoop = JOB.scoopUp; if (shelter || !pick(ws)) goHome(ws); break; }
      if (t < 1.2) { const e = wrap(Math.atan2(f.x - b.x, f.z - b.z) - b.yaw), dy = clamp(e, -DRIVE.wMax * dt, DRIVE.wMax * dt); if (Math.abs(dy) > 1e-5) { move(b, 0, dy, dt); ws.moving = true; } }
      ws.scoop = t < 3 ? JOB.scoopUp + (JOB.scoopDown - JOB.scoopUp) * sm(1.2, 2.5, t) : JOB.scoopDown + (JOB.scoopUp - JOB.scoopDown) * sm(3.4, 4.9, t);
      if (t >= 2.9 && ws.held < 0) { const w = sim.pl.work[ws.siteI]; ws.held = ws.siteI; ws.load = w.kind; ws.backWas = sim.litter[ws.siteI].back; sim.litter[ws.siteI].back = 900; note(ws, 'scooped'); }   /* in the scoop: the tide cannot bring it in meanwhile */
      if (t >= JOB.gatherT) { ws.state = WS.CARRY; ws.queue = [ws.drop]; ws.since = 0; }
      break; }
    case WS.CARRY: if (run()) { ws.state = WS.DROP; ws.timer = 0; ws.land = { x: b.x, z: b.z, y: ws.H(b.x, b.z) }; } break;
    case WS.DROP: { const t = (ws.timer += dt);
      ws.scoop = t < 2 ? JOB.scoopUp + (JOB.scoopTip - JOB.scoopUp) * sm(0, 1.4, t) : JOB.scoopTip + (JOB.scoopUp - JOB.scoopTip) * sm(2.4, 3.6, t);
      if (t >= 1.8 && ws.held >= 0) { const l = sim.litter[ws.held], w = sim.pl.work[ws.held]; if (l && w && !w.dead && l.back < 1e8) { l.back = 0; ws.delivered++; note(ws, 'put ashore'); } ws.held = -1; ws.load = null; ws.trips++; }   /* the pile is back on the shore: the camp's routine shows it and a land robot comes for it */
      if (t >= JOB.dropT) { if (shelter || !pick(ws)) goHome(ws); else note(ws, 'out'); }
      break; }
    case WS.HOME: ws.scoop = JOB.scoopUp; if (run()) { ws.state = WS.REST; ws.timer = 5; ws.land = { x: b.x, z: b.z, y: ws.H(b.x, b.z) }; } break;
  }
  return ws;
}
function jobRun(ws, seconds, campStep, env) { const hh = .25; let t = 0; while (t < seconds - 1e-9) { const d = Math.min(hh, seconds - t); if (campStep) campStep(ws.sim, d, env); jobStep(ws, d); t += d; } return ws; }

/* ================= PART 2: the THREE side ================= */
function geoBuilder(THREE) {
  const P = [], C = [];
  const tri = (a, b, c, col) => { P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let k = 0; k < 3; k++) C.push(col[0], col[1], col[2]); };
  const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const G = { tri, quad, n: () => P.length / 9,
    box(cx, cy, cz, w, h, d, col) { const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
      quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); },
    /* rings: lists of points (same count); cols(k, j): colour of the face between ring k and k+1 at side j */
    loft(rings, cols, caps) { for (let k = 0; k + 1 < rings.length; k++) { const A = rings[k], B = rings[k + 1], n = A.length; for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; quad(A[j], A[j2], B[j2], B[j], cols(k, j)); } }
      if (caps) for (const R of [rings[0], rings[rings.length - 1]]) for (let j = 1; j + 1 < R.length; j++) tri(R[0], R[j], R[j + 1], caps); },
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; } };
  return G;
}
/* one screw about its own z axis, centred: a drum with coned ends and a thick helical blade of the given hand */
function screwGeo(THREE, hand, col) {
  const G = geoBuilder(THREE), M = MODEL, L = M.len, n = 12, ring = (r, z) => { const o = []; for (let j = 0; j < n; j++) { const a = j / n * TAU; o.push([r * Math.cos(a), r * Math.sin(a), z]); } return o; };
  G.loft([ring(.018, -L / 2 - .07), ring(M.rDrum, -L / 2 + .03), ring(M.rDrum, L / 2 - .03), ring(.018, L / 2 + .07)], () => col.drum, col.drum);
  const nDrum = G.n(), per = 20, N = M.turns * per, th = .017, ri = M.rDrum - .006, kk = hand * M.pitch / TAU;   /* the blade: N segments, each a front face, a back face and the rim */
  const at = i => { const z = -L / 2 + .02 + (L - .04) * i / N, a = hand * TAU * (z + L / 2) / M.pitch, k = Math.min(1, i / (per * .5), (N - i) / (per * .5)), r1 = ri + (M.rBlade - ri) * (.12 + .88 * k), c = Math.cos(a), s = Math.sin(a);
    return { c, s, r1, i0f: [ri * c, ri * s, z + th], i0b: [ri * c, ri * s, z - th], o1f: [r1 * c, r1 * s, z + th * .5], o1b: [r1 * c, r1 * s, z - th * .5] }; };
  const NR = [];                                                          /* the normals of the blade are the helicoid's own (smooth along the thread: flat facets read as wheel spokes) */
  const hn = (q, r, sg) => { const l = Math.hypot(kk, r) || 1; return [sg * kk * q.s / l, -sg * kk * q.c / l, sg * r / l]; }, rn = q => [q.c, q.s, 0];
  const face = (a, b, c, d, na, nb, nc, nd, cl) => { G.quad(a, b, c, d, cl); NR.push(na, nb, nc, na, nc, nd); };
  let p = at(0);
  for (let i = 1; i <= N; i++) { const q = at(i);
    face(p.i0f, p.o1f, q.o1f, q.i0f, hn(p, ri, 1), hn(p, p.r1, 1), hn(q, q.r1, 1), hn(q, ri, 1), col.blade);
    face(p.i0b, q.i0b, q.o1b, p.o1b, hn(p, ri, -1), hn(q, ri, -1), hn(q, q.r1, -1), hn(p, p.r1, -1), col.bladeB);
    face(p.o1f, p.o1b, q.o1b, q.o1f, rn(p), rn(p), rn(q), rn(q), col.rim); p = q; }
  const geo = G.build(), nor = geo.attributes.normal.array; for (let i = 0; i < NR.length; i++) { nor[(nDrum * 3 + i) * 3] = NR[i][0]; nor[(nDrum * 3 + i) * 3 + 1] = NR[i][1]; nor[(nDrum * 3 + i) * 3 + 2] = NR[i][2]; }
  return { geo, tris: G.n() };
}
function create(o) {
  const THREE = o.THREE, H = o.H, lin = o.lin || (c => c), sim = o.sim;
  const ws = jobCreate(sim, { H, rectDist: o.rectDist });
  const group = new THREE.Group(); group.name = 'water_robot'; o.scene.add(group);
  const mat = o.propsMat || new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const col = { hull: lin([.80, .79, .73]), hullD: lin([.56, .33, .20]), deck: lin([.46, .48, .49]), dark: lin([.20, .22, .24]), pod: lin([.44, .48, .42]), podD: lin([.33, .37, .32]), panel: lin([.10, .15, .24]), frame: lin([.58, .59, .58]),
    drum: lin([.20, .22, .25]), blade: lin([.66, .67, .64]), bladeB: lin([.42, .44, .45]), rim: lin([.88, .58, .20]), wood: lin([.58, .50, .36]), woodD: lin([.40, .32, .22]), blue: lin([.18, .32, .55]), white: lin([.80, .80, .76]), steel: lin([.46, .48, .49]), rust: lin([.56, .33, .20]) };
  const M = MODEL, node = new THREE.Group(); node.name = 'water_robot_body'; node.scale.setScalar(E); node.rotation.order = 'YXZ'; group.add(node);
  const mesh = (geo, m, par) => { const k = new THREE.Mesh(geo, m || mat); k.castShadow = true; k.receiveShadow = true; k.frustumCulled = false; (par || node).add(k); return k; };
  let tris = 0;
  /* ---- the fixed body: two hulls, two cross beams with the screw hangers, the pod with its panel, the mast ---- */
  { const G = geoBuilder(THREE);
    for (const sx of [1, -1]) { const xc = sx * .43, W = .16, yt = .33;
      const st = [[-.64, .5, .09], [-.54, 1, 0], [.30, 1, 0], [.52, .8, .04], [.68, .22, .12]].map(q => { const w = W * q[1], yb = .115 + q[2], z = q[0]; return [[xc - w / 2, yt, z], [xc + w / 2, yt, z], [xc + w / 2, yb + .07, z], [xc + w / 4, yb, z], [xc - w / 4, yb, z], [xc - w / 2, yb + .07, z]]; });
      G.loft(st, (k, j) => j === 0 ? col.deck : (j === 2 || j === 3 || j === 4) ? col.hullD : col.hull, col.hull);
      G.box(xc, yt + .012, -.1, W * .62, .024, .62, col.dark);                                    /* a tread strip on the hull top */ }
    for (const z of [-.585, .585]) { G.box(0, .355, z, 1.0, .05, .06, col.frame);                 /* cross beam */
      for (const sx of [1, -1]) { G.box(sx * M.track / 2, .25, z, .05, .2, .05, col.deck); G.box(sx * M.track / 2, M.axisY, z, .075, .075, .05, col.dark); } }   /* hanger and bearing block */
    for (const sx of [1, -1]) G.box(sx * .325, .37, 0, .03, .035, 1.2, col.frame);                /* two side rails tie the beams (outside the screws, so the screws show from above) */
    G.box(0, .365, -.25, .68, .03, .035, col.frame);                                             /* the pod sits aft, on the stern beam and this one */
    G.box(0, .47, -.42, .36, .15, .38, col.pod); G.box(0, .40, -.42, .30, .03, .32, col.podD);
    G.box(0, .556, -.42, .34, .016, .34, col.panel); for (const z of [-.505, -.42, -.335]) G.box(0, .566, z, .34, .004, .008, col.frame);   /* the solar lid */
    G.box(.13, .62, -.56, .018, .16, .018, col.dark);                                            /* the lamp mast */
    G.box(0, .47, -.225, .22, .05, .012, col.dark);                                                /* a dark front band (no face: a sensor slot) */
    for (const sx of [1, -1]) G.box(sx * .27, .36, .6, .04, .09, .05, col.deck);                  /* the scoop's hinge blocks */
    mesh(G.build()); tris += G.n(); }
  /* ---- the screws ---- */
  const scr = {};
  for (const side of ['left', 'right']) { const sg = screwGeo(THREE, M.hand[side], col), m = mesh(sg.geo); m.position.set((side === 'left' ? 1 : -1) * M.track / 2, M.axisY, 0); m.name = 'screw_' + side; scr[side] = m; tris += sg.tris; }
  /* ---- the bow scoop: a hinged rake of tines; it dips to gather and tips to put ashore ---- */
  const scoop = new THREE.Group(); scoop.position.set(0, .36, .6); scoop.name = 'scoop'; node.add(scoop);
  { const G = geoBuilder(THREE); for (const sx of [1, -1]) G.box(sx * .27, 0, .17, .025, .025, .34, col.frame);
    G.box(0, 0, .34, .58, .03, .03, col.frame); for (let k = -4; k <= 4; k++) G.box(k * .066, -.045, .25, .014, .014, .2, col.dark);
    G.box(0, -.045, .15, .56, .02, .02, col.dark); for (const sx of [1, -1]) G.box(sx * .28, -.02, .25, .014, .07, .2, col.deck);
    mesh(G.build(), null, scoop); tris += G.n(); }
  /* the lamp: amber while it looks, green while it carries (the other robots' two lamp colours) */
  const lampM = new THREE.MeshLambertMaterial({ color: 0x222222, emissive: 0xffa010 }); lampM.name = 'Lamp';
  const lamp = mesh(new THREE.SphereGeometry(.034, 8, 6), lampM); lamp.position.set(.13, .715, -.56); tris += 8 * 2 + 8 * 2 * 4;
  /* ---- the pieces: one small shape per kind (in the scoop, and afloat off each site) ---- */
  const pieceGeo = {};
  { let G = geoBuilder(THREE); for (const [x, y, r] of [[-.07, 0, .1], [.06, .01, -.12], [0, .045, .02]]) { const c = Math.cos(r), s = Math.sin(r), w = .05, l = .2; G.loft([[[x - l * c - w * s, y, -l * s + w * c], [x - l * c + w * s, y, -l * s - w * c], [x - l * c + w * s, y + .03, -l * s - w * c], [x - l * c - w * s, y + .03, -l * s + w * c]], [[x + l * c - w * s, y, l * s + w * c], [x + l * c + w * s, y, l * s - w * c], [x + l * c + w * s, y + .03, l * s - w * c], [x + l * c - w * s, y + .03, l * s + w * c]]], (k, j) => j % 2 ? col.woodD : col.wood, col.woodD); } pieceGeo.wood = G.build();
    G = geoBuilder(THREE); G.box(-.07, .04, 0, .13, .1, .13, col.blue); G.box(.08, .03, .03, .1, .08, .16, col.white); G.box(-.07, .095, 0, .05, .02, .05, col.white); pieceGeo.plastic = G.build();
    G = geoBuilder(THREE); G.box(0, .035, 0, .22, .07, .15, col.steel); G.box(.03, .08, .01, .12, .03, .1, col.rust); pieceGeo.metal = G.build(); }
  const loadM = {}; for (const k in pieceGeo) { const m = mesh(pieceGeo[k], null, scoop); m.position.set(0, -.035, .24); m.visible = false; loadM[k] = m; }
  const floats = sim.pl.work.map(w => { const m = mesh(pieceGeo[w.kind] || pieceGeo.wood, null, group); m.scale.setScalar(E); m.visible = false; return m; });
  const st = { T: 0, y: 0, k: 0, hold: false };
  const waveH = (x, z) => (o.waveH ? o.waveH(x, z) : o.tide());
  function place(dt) {
    const b = ws.b, fl = .58 * E, fw = .40 * E, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), lx = Math.cos(b.yaw), lz = -Math.sin(b.yaw);
    const hf = H(b.x + fx * fl, b.z + fz * fl), hb = H(b.x - fx * fl, b.z - fz * fl), hl = H(b.x + lx * fw, b.z + lz * fw), hr = H(b.x - lx * fw, b.z - lz * fw), hc = H(b.x, b.z);
    const yG = Math.max(hc, (hf + hb + hl + hr) / 4) - .015;                        /* on its screws on the sand (they bite a little) */
    const wf = waveH(b.x + fx * fl, b.z + fz * fl), wb = waveH(b.x - fx * fl, b.z - fz * fl), wl = waveH(b.x + lx * fw, b.z + lz * fw), wr = waveH(b.x - lx * fw, b.z - lz * fw);
    const yW = (wf + wb + wl + wr) / 4 - M.waterline * E;                           /* afloat: the water line is well up the hulls, so it rides lower, and it follows the page's own waves */
    const k = sm(0, .12, yW - yG); st.k = k; st.y = Math.max(yG, yW);
    node.position.set(b.x, st.y, b.z);
    node.rotation.set(-(Math.atan2(hf - hb, 2 * fl) * (1 - k) + Math.atan2(wf - wb, 2 * fl) * k), b.yaw, Math.atan2(hl - hr, 2 * fw) * (1 - k) + Math.atan2(wl - wr, 2 * fw) * k);
    scr.left.rotation.z = ws.b.aL; scr.right.rotation.z = ws.b.aR; scoop.rotation.x = ws.scoop;
    for (const kd in loadM) loadM[kd].visible = ws.load === kd;
    lampM.emissive.setRGB(ws.load ? .3 : 1, ws.load ? .95 : .62, ws.load ? .32 : .08); lampM.emissiveIntensity = ws.state === WS.REST ? .5 : 2.2;
    floats.forEach((m, i) => { const f = floating(ws, i) ? floatOf(ws, i) : null; m.visible = !!f; if (f) { m.position.set(f.x, waveH(f.x, f.z) - .03 * E, f.z); m.rotation.set(Math.sin(st.T * .9 + i) * .06, i * 1.7, Math.cos(st.T * .7 + i * 2) * .06); } });
  }
  function frame(dt, T) { st.T = T; if (!st.hold) { let rem = dt; while (rem > 1e-6) { const d = Math.min(.25, rem); jobStep(ws, d); rem -= d; } } place(dt); }
  const api = { ws: () => ws, tris: () => Math.round(tris), node, group, screws: scr, scoop,
    state: () => ({ state: ws.state, x: ws.b.x, z: ws.b.z, yaw: ws.b.yaw, y: st.y, afloat: st.k, v: ws.b.v, w: ws.b.w, aL: ws.b.aL, aR: ws.b.aR, odo: ws.b.odo, path: ws.b.path, load: ws.load, site: ws.siteI, delivered: ws.delivered, trips: ws.trips, scoop: ws.scoop, berth: ws.berth, ground: H(ws.b.x, ws.b.z), log: ws.log.slice(-8) }),
    /* tests and pictures: run the camp routine and the job forward together; hold the job and pose the machine by hand */
    advance(seconds, campAdvance) { let t = 0; while (t < seconds - 1e-9) { const d = Math.min(.25, seconds - t); if (campAdvance) campAdvance(d); jobStep(ws, d); t += d; } place(.25); return api.state(); },
    hold: v => { st.hold = !!v; }, pose(x, z, yaw, aL, aR, scoopA, load) { ws.b.x = x; ws.b.z = z; ws.b.yaw = yaw; if (fin(aL)) ws.b.aL = aL; if (fin(aR)) ws.b.aR = aR; if (fin(scoopA)) ws.scoop = scoopA; ws.load = load || null; place(.1); return api.state(); } };
  place(.1);
  return { frame, api, group };
}
const API = { E, MODEL, DRIVE, JOB, WS, screwStep, screwRates, helix, helixMeasure, driveStep, move, seaRay, jobCreate, jobStep, jobRun, floating, floatOf, create };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_WATER_ROBOT = API;
})(typeof window !== 'undefined' ? window : globalThis);
