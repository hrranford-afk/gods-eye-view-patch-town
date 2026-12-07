/* THE FIRST REAL ROAD, the pure model (The Gift). Owner, 6 December 09:50 (GIFT_MASTER_PLAN.md, "the first real road"); roles after 5 December 20:00.
   Pure logic: no page, no 3D, no clock, no random. Runs in node (road/tests/test_lay.js) and in the browser. The page layer is ../road_lay.js.

   ONE short road, from camp to the jetty, laid by ONE team.
     1  SUGGEST   the robots suggest a line: stakes with a string between them. The line is planned on a grid of terrain cells with the path ledger's own rules
                  (../paths/terrain.js says which ground may carry a path: not wet, not steeper than 15 percent; ../paths/route.js plans the cheapest legal route).
     2  APPROVE   the owner approves the line, or drags a stake first. A stake may only stand where a robot can drive, the string between two stakes must lie on such ground,
                  the two end stakes stay near camp and near the jetty, and the road stays short. A refused move is { ok: false, why, text } and changes nothing.
     3  LAY       a team lays it. Three jobs: LOAD with the scoop, CARRY AND SPREAD (hopper and spreader), ROLL with the drum. Which robot may take which part is the
                  parts model's own fit rule (../head/road_model.js: mount size, place, safe payload, tip limit); a robot that cannot take the hopper tows it on a trailer.
                  With three robots all three work at once: the loader fills the hopper at the beach while the roller rolls what was laid; the carrier lays while the
                  roller rolls a few metres behind it and the loader digs the next scoop. With two robots the roller also loads: it loads first and rolls last.
     STONE        a real shore material. It lies in ONE beach patch (whole kg), and moves only by the parts model's own calls: dig (patch to scoop), tip (scoop to hopper),
                  spread (hopper to road, by the metre driven), spill (scoop to ground). Rolling changes no count. Every move writes one numbered line in the log,
                  and audit() replays the log from the start and compares it with the counts: beach + scoop + hopper + road + spilt = what lay on the beach at the start.
                  The shore is not stripped: the job may take at most SHORE_CAP kg.
   TIME           step(L, dt) is cut into steps of at most 1/30 s, so the same seconds give the same road at any frame rate.
   NOT HERE       fitting the parts is not acted (a part is on its robot from the moment the line is approved). Setting the stakes is not acted. No weather, no charge,
                  no wear. The robots keep clear of each other by the plan of the work (who is where when), not by a general collision rule.
   Numbers are game numbers (PROPOSALS), not engineering. */
(function (root) {
'use strict';
const NODE = typeof module !== 'undefined' && module.exports;
const RM = NODE ? require('../head/road_model.js') : root.LI_ROAD_MODEL;
const PT = NODE ? require('../paths/terrain.js') : root.Paths && root.Paths.terrain;
const PR = NODE ? require('../paths/route.js') : root.Paths && root.Paths.route;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const no = (why, text) => ({ ok: false, why, text });

const C = {
  CELL: 3,                 /* m: one terrain cell of the survey grid (the path ledger's grid is at most 16 x 16 cells) */
  WET2: .30, WET3: .12, DAMP: .45,   /* m above the still sea: lower ground than this is wet (2), standing water (3), damp (1) */
  STAKE_GAP: 4.6, MIN_GAP: 1.6,      /* m: a stake about every STAKE_GAP along the line; two stakes never closer than MIN_GAP */
  MIN_LEN: 6, MAX_LEN: 24,           /* m: the first road is short */
  END_R: 3.2,                        /* m: an end stake stays this near to its end (camp, jetty) */
  TURN_MAX: 50 * PI / 180,           /* the line may not bend more than this at a stake: the robots drive it */
  KEEP: 2.6,                         /* m: a stake keeps this far from the stone patch and from the two places beside it */
  PATCH_KG: 300, SHORE_CAP: 260,     /* kg: the stone in the beach patch; the most this job may take from it */
  V: .9, V_LAY: .42, V_ROLL: .5, TURN: 1.1,   /* m/s on the way, laying, rolling; rad/s turning on the spot */
  PASSES: 2,                         /* the drum goes over every length of stone this many times before it counts as rolled */
  WAIT: 1.6, SWEEP_MIN: 2.5,         /* m: the roller waits with its drum this far before the first stake; behind a working spreader it turns back only for this much unrolled strip */
  GAP: 2.8, HOLD: 3.2,               /* m: the roller's drum stays GAP behind the spreader; it holds HOLD short of the strip's end while the carrier is away for stone */
  JOIN: 2.5,                         /* m before the jetty end: where the carrier joins and leaves the line */
  DRUM_HALF: .36,                    /* m: a drop is rolled when the drum's axle is within this of it */
  T: { reach: 1.5, dig: .6, lift: .9, swing: 1.5, tip: .9 },   /* s: the scoop's cycle */
  REACH: 3.1,                        /* m: the scoop reaches this far from where the loader stands */
  GEOM: { roller: { drum: .58, half: 1.5 }, family: { rear: 1.75, hop: 1.39, half: 1.2 }, crab: { rear: 1.5, hop: 0, half: 1.5 }, barge: { rear: 1.4, hop: 0, half: 1.3 } },
  SUB: 1 / 30
};
const ROLES = ['loader', 'carrier', 'roller'];

/* ---------------------------------------------------------------- the ground ---------------------------------------------------------------- */
/* o = { x0, z0, w, h, cell, H(x, z) -> metres above the still sea, blocked(x, z) -> true where something stands (optional) }
   Each cell gets the path ledger's facts: slope in percent (the steepest of five places in it, each taken over 2.6 m), wetness from its lowest place, surface from its height. */
function makeGround(o) {
  if (!o || typeof o.H !== 'function') throw new Error('lay: the ground needs a height function');
  const cell = o.cell || C.CELL, w = clamp(o.w | 0, 1, PT.MAX_SIDE), h = clamp(o.h | 0, 1, PT.MAX_SIDE), cells = [], avoid = [], e = 1.3;   /* e: the slope is taken over a robot's own length, not over one stone */
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let lo = 1e9, sl = 0, blk = false;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const x = o.x0 + (i + (a + .5) / 3) * cell, z = o.z0 + (j + (b + .5) / 3) * cell, y = o.H(x, z); lo = Math.min(lo, y);
      if ((a + b) % 2 === 0) sl = Math.max(sl, hyp((o.H(x + e, z) - o.H(x - e, z)) / (2 * e), (o.H(x, z + e) - o.H(x, z - e)) / (2 * e))); if (o.blocked && o.blocked(x, z)) blk = true; }
    cells.push({ slope: clamp(Math.round(sl * 100), 0, 100), wetness: lo < C.WET3 ? 3 : lo < C.WET2 ? 2 : lo < C.DAMP ? 1 : 0, protectedHabitat: false, surface: lo < 1 ? 'sand' : 'grass' }); if (blk) avoid.push(j * w + i);
  }
  return { x0: o.x0, z0: o.z0, cell, H: o.H, grid: PT.makeGrid({ w, h, cells }), avoid, avoidSet: new Set(avoid) };
}
const cellAt = (G, x, z) => { const i = Math.floor((x - G.x0) / G.cell), j = Math.floor((z - G.z0) / G.cell); return i < 0 || j < 0 || i >= G.grid.w || j >= G.grid.h ? -1 : j * G.grid.w + i; };
const centre = (G, c) => ({ x: G.x0 + (c % G.grid.w + .5) * G.cell, z: G.z0 + (Math.floor(c / G.grid.w) + .5) * G.cell });
/* may a robot drive at (x, z)? The path ledger's legality, in plain words */
function drivable(G, x, z) {
  const c = cellAt(G, x, z); if (c < 0) return no('off_map', 'that is outside the ground the robots have looked at');
  if (G.avoidSet.has(c)) return no('blocked', 'something stands there');
  const l = PT.legality(G.grid.cells[c]); if (!l.legal) return no(l.reasons[0] === 'wetland' ? 'wet' : l.reasons[0] === 'too steep' ? 'steep' : 'habitat', 'that ground is ' + (l.reasons[0] === 'wetland' ? 'too wet' : l.reason) + ': a robot cannot drive there');
  return { ok: true };
}
function segClear(G, a, b) { const d = hyp(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / .5)); for (let k = 0; k <= n; k++) { const r = drivable(G, a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n); if (!r.ok) return r; } return { ok: true }; }
/* way points from a to b over ground a robot can drive: the route planner's cells, pulled straight where the straight line is clear */
function routeTo(G, a, b) {
  if (segClear(G, a, b).ok) return { ok: true, pts: [{ x: b.x, z: b.z }] };
  const ca = cellAt(G, a.x, a.z), cb = cellAt(G, b.x, b.z); if (ca < 0 || cb < 0) return no('off_map', 'that is outside the ground the robots have looked at');
  let r; try { r = PR.planRoute(G.grid, ca, cb, { avoid: G.avoid.filter(c => c !== ca) }); } catch (e) { return no('no_route', e.message); }
  if (!r.ok) return no('no_route', r.reason);
  const pts = [a].concat(r.cells.slice(1, -1).map(c => centre(G, c)), [b]), out = []; let i = 0;
  while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !segClear(G, pts[i], pts[j]).ok) j--; out.push({ x: pts[j].x, z: pts[j].z }); i = j; }
  return { ok: true, pts: out };
}

/* ---------------------------------------------------------------- the line ---------------------------------------------------------------- */
function lineOf(st) { const cum = [0]; for (let i = 1; i < st.length; i++) cum.push(cum[i - 1] + hyp(st[i].x - st[i - 1].x, st[i].z - st[i - 1].z)); return { st, cum, len: cum[cum.length - 1] }; }
/* the point s metres along the line; before its start and past its end the first and last stretch run on straight */
function ptAt(Ln, s) {
  const st = Ln.st, n = st.length; let k = 0; if (s >= Ln.len) k = n - 2; else if (s > 0) { while (k < n - 2 && Ln.cum[k + 1] <= s) k++; }
  const a = st[k], b = st[k + 1], d = Ln.cum[k + 1] - Ln.cum[k] || 1, t = (s - Ln.cum[k]) / d; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
const yawAt = (Ln, s) => { const a = ptAt(Ln, s - .6), b = ptAt(Ln, s + .6); return Math.atan2(b.x - a.x, b.z - a.z); };
function suggest(G, from, to) {
  const a = drivable(G, from.x, from.z), b = drivable(G, to.x, to.z); if (!a.ok) return no(a.why, 'the camp end: ' + a.text); if (!b.ok) return no(b.why, 'the jetty end: ' + b.text);
  const r = routeTo(G, from, to); if (!r.ok) return no('no_route', 'the robots find no ground to drive from camp to the jetty');
  const corners = [{ x: from.x, z: from.z }].concat(r.pts), st = [corners[0]];
  for (let i = 1; i < corners.length; i++) { const p = corners[i - 1], q = corners[i], d = hyp(q.x - p.x, q.z - p.z), n = Math.max(1, Math.round(d / C.STAKE_GAP)); for (let k = 1; k <= n; k++) st.push({ x: p.x + (q.x - p.x) * k / n, z: p.z + (q.z - p.z) * k / n }); }
  return { ok: true, stakes: st };
}
/* is this a line the team can lay? The first failing rule, in plain words */
function checkLine(L, st) {
  const G = L.G, n = st.length; if (n < 2) return no('too_few', 'a line needs two stakes');
  if (hyp(st[0].x - L.from.x, st[0].z - L.from.z) > C.END_R) return no('end_camp', 'the first stake stays at the camp end of the road');
  if (hyp(st[n - 1].x - L.to.x, st[n - 1].z - L.to.z) > C.END_R) return no('end_jetty', 'the last stake stays at the jetty end of the road');
  for (let i = 0; i < n; i++) { const r = drivable(G, st[i].x, st[i].z); if (!r.ok) return r; }
  if (L.site) for (const p of st) for (const q of [L.site.patch, L.site.bay, L.site.stand]) if (hyp(p.x - q.x, p.z - q.z) < C.KEEP) return no('patch', 'too close to the stone patch: the robots load there');
  for (let i = 1; i < n; i++) { if (hyp(st[i].x - st[i - 1].x, st[i].z - st[i - 1].z) < C.MIN_GAP) return no('too_close', 'two stakes are too close together'); const r = segClear(G, st[i - 1], st[i]); if (!r.ok) return no(r.why, 'between two stakes ' + r.text.replace(/^that ground/, 'the ground')); }
  for (let i = 1; i < n - 1; i++) { const a = Math.atan2(st[i].x - st[i - 1].x, st[i].z - st[i - 1].z), b = Math.atan2(st[i + 1].x - st[i].x, st[i + 1].z - st[i].z); if (Math.abs(wrap(b - a)) > C.TURN_MAX) return no('too_sharp', 'the line bends too sharply there for the robots to drive it'); }
  const len = lineOf(st).len; if (len > C.MAX_LEN) return no('too_long', 'the first road is short: ' + C.MAX_LEN + ' m at most'); if (len < C.MIN_LEN) return no('too_short', 'that is too short to be a road');
  return { ok: true, len };
}

/* ---------------------------------------------------------------- the team ---------------------------------------------------------------- */
/* robots = [{ id, kind, able }]. The fit rule of the parts model decides: every part is tried on a bare robot of that kind, in a world of its own.
   roller   the robot with the drum.    carrier  a robot that takes hopper and spreader; or, with no such robot, one that tows the hopper on a trailer and takes the spreader.
   loader   a third robot that takes the scoop; with only two robots the roller takes the scoop as well.
   Returns { ok, roller, carrier, loader, trailer, size, fits: [{ unit, part }] } or a refusal. */
function tryParts(kind, parts, towHopper) {
  const W = RM.create(); RM.addRobot(W, 'r', kind); let on = 'r';
  if (towHopper) { RM.addTrailer(W, 't'); if (!RM.place(W, 'r', 'tow_hitch').ok || !RM.hitchTrailer(W, 'r', 't').ok || !RM.place(W, 't', 'hopper').ok) return false; }
  for (const p of parts) if (!RM.place(W, on, p).ok) return false; return RM.audit(W).length === 0;
}
function pickTeam(robots) {
  const able = (robots || []).filter(r => r && r.able !== false && RM.kindOf(r.kind) && !RM.FRAMES[RM.kindOf(r.kind)].towed).map(r => ({ id: r.id, kind: RM.kindOf(r.kind) }));
  const roller = able.find(r => r.kind === 'roller'); if (!roller) return no('no_roller', 'the road needs the roller: its drum presses the stone flat');
  const rest = able.filter(r => r.id !== roller.id); if (!rest.length) return no('one_robot', 'one robot cannot lay a road: it needs a second to carry the stone');
  let carrier = rest.find(r => tryParts(r.kind, ['hopper', 'spreader'], false)), trailer = false;
  if (!carrier) { carrier = rest.find(r => tryParts(r.kind, ['spreader'], true)); trailer = !!carrier; }
  if (!carrier) return no('no_carrier', 'no robot here can carry or tow the hopper');
  const third = rest.find(r => r.id !== carrier.id && tryParts(r.kind, ['scoop'], false)), loader = third || roller;
  if (!third && !tryParts('roller', ['scoop'], false)) return no('no_loader', 'no robot here can take the scoop');
  const fits = trailer ? [{ unit: carrier.id, part: 'tow_hitch' }, { unit: carrier.id, part: 'trailer' }, { unit: carrier.id + '_trailer', part: 'hopper' }, { unit: carrier.id, part: 'spreader' }] : [{ unit: carrier.id, part: 'hopper' }, { unit: carrier.id, part: 'spreader' }];
  fits.push({ unit: loader.id, part: 'scoop' });
  return { ok: true, roller: roller.id, carrier: carrier.id, loader: loader.id, trailer, size: third ? 3 : 2, hopperOn: trailer ? carrier.id + '_trailer' : carrier.id, fits,
    kinds: { roller: 'roller', carrier: carrier.kind, loader: loader.kind } };
}

/* ---------------------------------------------------------------- the job ---------------------------------------------------------------- */
/* o = { ground (makeGround), from: { x, z } (camp end), to: { x, z } (jetty end), W (a parts world; made here when not given), side: 1 or -1 (optional: which side of the line the patch lies),
         patch: { x, z } (optional: the page may say where the beach stone lies), geom: { kind: { ... } } (optional, measured on the drawn robots) } */
function create(o) {
  if (!o || !o.ground || !o.from || !o.to) throw new Error('lay: create needs ground, from and to');
  const G = o.ground, W = o.W || RM.create(), s = suggest(G, o.from, o.to);
  const L = { G, W, from: { x: o.from.x, z: o.from.z }, to: { x: o.to.x, z: o.to.z }, phase: s.ok ? 'suggested' : 'refused', why: s.ok ? null : s.text, stakes: s.ok ? s.stakes : [], line: null, site: null, team: null, bots: {}, t: 0, log: [], drops: [], laidTo: 0,
    scoop: { ph: 'idle', t: 0 }, need: 0, say: '', geom: Object.assign({}, C.GEOM, o.geom || {}), lost: [], moves: 0 };
  if (!s.ok) return L;
  /* the beach stone patch: beside the jetty end, on the lower (beach) side when both sides can be driven; the carrier's place and the loader's place beside it
     (the first place, of thirty tried on both sides, where the three spots can be driven; the lowest ground wins: that is the beach). When its part is done the carrier stands in its place by the patch again. */
  const ex = o.to.x - o.from.x, ez = o.to.z - o.from.z, el = hyp(ex, ez) || 1, d = { x: ex / el, z: ez / el }, nrm = { x: d.z, z: -d.x };
  const siteFor = (side, back, lat) => { const P = o.patch ? { x: o.patch.x, z: o.patch.z } : { x: o.to.x - d.x * back + nrm.x * side * lat, z: o.to.z - d.z * back + nrm.z * side * lat }, u = { x: -nrm.x * side, z: -nrm.z * side };
    const hop = { x: P.x + u.x * 1.75, z: P.z + u.z * 1.75 }, stand = { x: P.x + u.x * .875 + d.x * 2.0, z: P.z + u.z * .875 + d.z * 2.0 };
    return { side, patch: P, hop, stand, d, u, bayYaw: Math.atan2(-d.x, -d.z), standYaw: Math.atan2((P.x + hop.x) / 2 - stand.x, (P.z + hop.z) / 2 - stand.z) }; };
  const okSite = S => cellAt(G, S.patch.x, S.patch.z) >= 0 && !G.avoidSet.has(cellAt(G, S.patch.x, S.patch.z)) && G.H(S.patch.x, S.patch.z) >= C.WET2 + .05 && [S.hop, S.stand, { x: S.hop.x - S.d.x * 1.4, z: S.hop.z - S.d.z * 1.4 }, { x: S.hop.x - S.d.x * 2.6, z: S.hop.z - S.d.z * 2.6 }].every(p => drivable(G, p.x, p.z).ok);
  const cand = []; for (const side of (o.side ? [o.side] : [1, -1])) for (const back of [0, 1.5, 3, 4.5, 6]) for (const lat of [4.4, 5.2, 6]) { const S = siteFor(side, back, lat); if (okSite(S)) cand.push(S); if (o.patch) break; }
  cand.sort((a, b) => G.H(a.patch.x, a.patch.z) - G.H(b.patch.x, b.patch.z) || hyp(a.patch.x - o.to.x, a.patch.z - o.to.z) - hyp(b.patch.x - o.to.x, b.patch.z - o.to.z));
  if (!cand.length) { L.phase = 'refused'; L.why = 'the robots find no dry beach beside the jetty end for the stone'; return L; }
  L.site = cand[0]; L.site.bay = { x: L.site.hop.x, z: L.site.hop.z };   /* the carrier's own place is set when the team is known (its hopper stands at site.hop) */
  const pr = RM.addPile(W, 'beach', C.PATCH_KG); if (!pr.ok && W.piles.beach === undefined) throw new Error('lay: ' + pr.text);
  L.batch = o.batch > 0 ? Math.min(RM.HOPPER_KG, o.batch) : 0; L.origin = W.piles.beach; L.line = lineOf(L.stakes); return L;
}
const lenOf = L => L.line ? L.line.len : 0;
/* THE OWNER DRAGS A STAKE: only before the line is approved; the whole line must still pass checkLine */
function moveStake(L, i, x, z) {
  if (L.phase !== 'suggested') return no('not_now', L.phase === 'refused' ? 'there is no line to move' : 'the line is approved: the stakes stay');
  if (!(i >= 0 && i < L.stakes.length) || !Number.isFinite(x) || !Number.isFinite(z)) return no('no_stake', 'there is no such stake');
  const st = L.stakes.map(p => ({ x: p.x, z: p.z })); st[i] = { x, z }; const r = checkLine(L, st); if (!r.ok) return r;
  L.stakes = st; L.line = lineOf(st); L.moves++; return { ok: true, len: r.len };
}
/* THE OWNER APPROVES: the team is chosen from the robots that can work now, the parts go on by the fit rule, the stone needed is worked out */
function approve(L, robots) {
  if (L.phase !== 'suggested') return no('not_now', L.phase === 'refused' ? 'there is no line to approve: ' + L.why : 'the line is already approved');
  const c = checkLine(L, L.stakes); if (!c.ok) return c;
  const tm = pickTeam(robots); if (!tm.ok) return tm;
  const need = Math.floor(c.len * RM.RATE + 1e-9); if (Math.ceil(need / RM.SCOOP_KG) * RM.SCOOP_KG > Math.min(C.SHORE_CAP, L.W.piles.beach)) return no('stone_short', 'the beach patch cannot give ' + need + ' kg: the shore is not stripped');
  /* the parts: tried first in a copy of nothing, then fitted for real (a refusal here leaves the world as it was) */
  const W = L.W, undo = [];
  const back = () => { for (const u of undo.reverse()) u(); };
  for (const f of tm.fits) { const base = f.unit.replace(/_trailer$/, ''); if (!W.units[base]) { RM.addRobot(W, base, (robots.find(r => r.id === base) || {}).kind); undo.push(() => { if (!Object.keys(W.units[base].fitted).length && !W.units[base].tows) delete W.units[base]; }); }
    let r; if (f.part === 'trailer') { RM.addTrailer(W, f.unit + '_trailer'); r = RM.hitchTrailer(W, f.unit, f.unit + '_trailer'); if (r.ok) undo.push(() => { RM.unhitch(W, f.unit); delete W.units[f.unit + '_trailer']; }); else delete W.units[f.unit + '_trailer']; }
    else { if (RM.instOf(W, f.unit, f.part)) continue; r = RM.place(W, f.unit, f.part); if (r.ok) undo.push(() => RM.unfit(W, f.unit, r.mount)); }
    if (!r.ok) { back(); return no(r.why, 'the ' + f.part.replace('_', ' ') + ' does not go on: ' + r.text); } }
  if (!W.units[tm.roller]) RM.addRobot(W, tm.roller, 'roller');
  L.team = tm; L.need = need; L.phase = 'working'; L.line = lineOf(L.stakes);
  L.site.bay = bayOf(L);
  for (const r of robots) if ([tm.roller, tm.carrier, tm.loader].indexOf(r.id) >= 0) L.bots[r.id] = { id: r.id, kind: RM.kindOf(r.kind), x: r.x || 0, z: r.z || 0, yaw: r.yaw || 0, here: false, legs: [], st: 'away', s: 0, face: 1, moving: false, working: false, why: 'on its way' };
  say(L); return { ok: true, team: tm, need, len: c.len };
}
const geomOf = (L, id) => { const b = L.bots[id] || {}, k = b.kind || (L.W.units[id] || {}).kind; return L.geom[k] || C.GEOM.family; };
/* where the carrier's middle stands while it is loaded: it faces camp (yaw bayYaw), its hopper rides hop metres behind its middle, and the hopper must stand at site.hop */
function bayOf(L) { const S = L.site, g = geomOf(L, L.team.carrier), k = L.team.trailer ? RM.FRAMES.trailer.hitchLen + g.half : g.hop; return { x: S.hop.x - S.d.x * k, z: S.hop.z - S.d.z * k }; }
/* a robot of the team is free to work from now, at this place (the page calls it when the camp gives the robot over) */
function arrive(L, id, x, z, yaw) {
  const b = L.bots[id]; if (!b) return no('not_team', id + ' is not in the team'); if (b.here) return { ok: true, already: true };
  b.x = x; b.z = z; b.yaw = yaw || 0; b.here = true; b.st = 'start'; b.hold = id === L.team.carrier ? 0 : id === L.team.roller ? 5 : 2.5; return { ok: true };   /* they set off one after another, not through each other */
}

/* ---------------------------------------------------------------- the stone (counted, logged, conserved) ---------------------------------------------------------------- */
function note(L, type, kg, from, to, by, cause) { L.log.push({ n: L.log.length + 1, t: +L.t.toFixed(2), type, kg, from, to, by, cause }); }
function stone(L) {
  const W = L.W; let scoop = 0, hopper = 0, road = 0, rolled = 0, spilt = 0;
  for (const id in W.units) for (const m in W.units[id].fitted) { const q = W.units[id].fitted[m]; if (q.part === 'scoop') scoop += q.kg || 0; else if (q.part === 'hopper') hopper += q.kg || 0; }
  for (const g of W.ground) { if (g.spilt) spilt += g.kg; else { road += g.kg; if (g.packed) rolled += g.kg; } }
  const beach = W.piles.beach || 0; return { beach, scoop, hopper, road, rolled, spilt, all: beach + scoop + hopper + road + spilt, origin: L.origin, taken: L.origin - beach };
}
/* the proof: the parts model's own audit; the numbered log, replayed from the start, gives every count; what left the beach is in the scoop, the hopper, on the road or spilt */
function audit(L) {
  const bad = RM.audit(L.W).slice(), s = stone(L), e = { beach: L.origin, scoop: 0, hopper: 0, road: 0, spilt: 0 }; let rolled = 0;
  L.log.forEach((q, i) => { if (q.n !== i + 1) bad.push('the log has a gap at line ' + (i + 1)); if (!q.cause) bad.push('log line ' + q.n + ' has no cause');
    if (q.type === 'roll') { rolled += q.kg; return; } if (!Number.isInteger(q.kg) || q.kg <= 0) bad.push('log line ' + q.n + ' moves ' + q.kg + ' kg'); if (e[q.from] === undefined || e[q.to] === undefined) { bad.push('log line ' + q.n + ' names an unknown place'); return; } e[q.from] -= q.kg; e[q.to] += q.kg; if (e[q.from] < 0) bad.push('log line ' + q.n + ' takes more than was at ' + q.from); });
  for (const k of ['beach', 'scoop', 'hopper', 'road', 'spilt']) if (e[k] !== s[k]) bad.push('the log says ' + e[k] + ' kg at ' + k + ', the count says ' + s[k]);
  if (rolled !== s.rolled) bad.push('the log says ' + rolled + ' kg rolled, the count says ' + s.rolled);
  if (s.all !== s.origin) bad.push('stone is not conserved: ' + s.all + ' kg against ' + s.origin + ' kg on the beach at the start');
  if (s.taken !== s.scoop + s.hopper + s.road + s.spilt) bad.push('what left the beach is not what the scoop, the hopper, the road and the spill hold');
  if (s.taken > C.SHORE_CAP) bad.push('more than the shore cap was taken');
  let dk = 0; for (const d of L.drops) { const g = L.W.ground[d.i]; if (!g || g.spilt || g.kg !== d.kg) bad.push('a length of road does not match its stone'); dk += d.kg; if (!(d.s1 >= d.s0 - 1e-9)) bad.push('a length of road runs backward'); } if (dk !== s.road) bad.push('the lengths of road hold ' + dk + ' kg, the count says ' + s.road);
  return bad;
}
const scoopOf = L => RM.instOf(L.W, L.team.loader, 'scoop'), hopperOf = L => RM.instOf(L.W, L.team.hopperOn, 'hopper'), spreaderOf = L => RM.instOf(L.W, L.team.carrier, 'spreader');
/* kg still to be dug: what the road needs less what the spreader has dropped and what is in the hopper and the scoop */
const toDig = L => L.need - (spreaderOf(L).out + hopperOf(L).kg + scoopOf(L).kg);
const toLay = L => L.need - spreaderOf(L).out;
/* the whole line has its stone (the meter has dropped what was needed, or the spreader has reached the last stake) */
const laidAll = L => toLay(L) <= 0 || L.laidTo >= L.line.len - .2;

/* ---------------------------------------------------------------- moving ---------------------------------------------------------------- */
/* a leg: { x, z } drive there (turning on the spot first), { yaw } turn to face, { rev: true } drive there backward */
function legStep(b, dt) {
  b.moving = false; const g = b.legs[0]; if (!g) return true;
  if (g.yaw !== undefined && g.x === undefined) { const d = wrap(g.yaw - b.yaw), m = C.TURN * dt; if (Math.abs(d) <= m) { b.yaw = g.yaw; b.legs.shift(); } else { b.yaw = wrap(b.yaw + Math.sign(d) * m); b.moving = true; } return !b.legs.length; }
  const dx = g.x - b.x, dz = g.z - b.z, D = hyp(dx, dz); if (D < 1e-6) { b.legs.shift(); return !b.legs.length; }
  const want = wrap(Math.atan2(dx, dz) + (g.rev ? PI : 0)), dy = wrap(want - b.yaw); b.moving = true;
  if (Math.abs(dy) > .02 && D > .08) { const m = C.TURN * dt; b.yaw = Math.abs(dy) <= m ? want : wrap(b.yaw + Math.sign(dy) * m); return false; }
  b.yaw = want; const mv = (g.v || C.V) * dt; if (mv >= D) { b.x = g.x; b.z = g.z; b.legs.shift(); } else { b.x += dx / D * mv; b.z += dz / D * mv; }
  return !b.legs.length;
}
function goTo(L, b, p, yaw) { const r = routeTo(L.G, b, p); b.legs = (r.ok ? r.pts : [{ x: p.x, z: p.z }]).map(q => ({ x: q.x, z: q.z })); if (yaw !== undefined) b.legs.push({ yaw }); }
/* on the line: the robot's middle is at sc metres along it, facing along it (face 1) or back along it (face -1) */
function onLine(L, b, sc, face) { const p = ptAt(L.line, sc); b.x = p.x; b.z = p.z; b.yaw = wrap(yawAt(L.line, sc) + (face < 0 ? PI : 0)); b.sc = sc; b.face = face; }
const lineFree = (L, id) => { const c = L.bots[L.team.carrier]; return id === L.team.carrier || !c || ['bay', 'parked', 'go_bay2', 'go_park', 'start', 'away', 'go_bay'].indexOf(c.st) >= 0; };

/* ---------------------------------------------------------------- the three jobs ---------------------------------------------------------------- */
function carrierStep(L, b, dt) {
  const S = L.site, g = geomOf(L, b.id), Ln = L.line, hp = hopperOf(L); b.working = false;
  switch (b.st) {
    case 'start': goTo(L, b, S.bay, S.bayYaw); b.st = 'go_bay'; b.why = 'going to the beach for stone'; break;
    case 'go_bay': case 'go_bay2': if (legStep(b, dt)) { b.st = 'bay'; b.why = 'waiting for stone'; } break;
    case 'bay': { const sc = scoopOf(L), busy = L.scoop.ph === 'swing' || L.scoop.ph === 'tip';
      const cap = L.batch || RM.HOPPER_KG, full = hp.kg >= toLay(L) || hp.kg + RM.SCOOP_KG > cap || laidAll(L);   /* (L.batch: the carrier leaves with part loads, so loading, laying and rolling overlap) */ b.why = 'its hopper is being filled'; b.working = true;
      if (full && !busy && !(sc.kg > 0 && hp.kg < toLay(L) && hp.kg + sc.kg <= cap)) {
        const tgt = L.laidTo + g.rear, join = Math.max(Ln.len - C.JOIN, tgt), pj = ptAt(Ln, join); b.legs = [{ x: pj.x, z: pj.z }, { yaw: wrap(yawAt(Ln, join) + PI) }]; b.st = 'to_line'; b.join = join; b.tgt = tgt; b.why = 'carrying stone to the road'; } break; }
    case 'to_line': if (legStep(b, dt)) { onLine(L, b, b.join, -1); b.st = 'down'; } break;
    case 'down': { const sc = Math.max(b.tgt, b.sc - C.V * dt); b.moving = true; onLine(L, b, sc, -1); if (sc <= b.tgt + 1e-9) { b.legs = [{ yaw: yawAt(Ln, sc) }]; b.st = 'turn'; } break; }
    case 'turn': if (legStep(b, dt)) { onLine(L, b, b.tgt, 1); RM.setJoint(L.W, L.team.hopperOn, 'hopper', 'gate', 1); b.st = 'lay'; b.why = 'laying stone'; } break;
    case 'lay': { const ds = Math.min(C.V_LAY * dt, Math.max(0, Ln.len + g.rear + .15 - b.sc)); b.moving = true; b.working = true; onLine(L, b, b.sc + ds, 1);
      const r = RM.spread(L.W, b.id, ds), ref = Math.min(Ln.len, b.sc - g.rear);
      if (r.ok && r.kg > 0) { L.drops.push({ i: r.drop, kg: r.kg, s0: L.laidTo, s1: ref, t: L.t }); L.laidTo = ref; note(L, 'spread', r.kg, 'hopper', 'road', b.id, 'the spreader dropped it over ' + ds.toFixed(3) + ' m driven'); }
      if (!r.ok || b.sc >= Ln.len + g.rear + .15 - 1e-9 || toLay(L) <= 0) { RM.setJoint(L.W, L.team.hopperOn, 'hopper', 'gate', 0); b.working = false;
        if (!laidAll(L)) { const join = Math.max(Ln.len - C.JOIN, b.sc); b.join = join; b.st = 'up'; b.why = 'going back for more stone'; } else { b.legs = [{ x: S.bay.x, z: S.bay.z }, { yaw: S.bayYaw }]; b.st = 'go_park'; b.why = 'clearing the road for the roller'; } } break; }
    case 'up': { const sc = Math.min(b.join, b.sc + C.V * dt); b.moving = true; onLine(L, b, sc, 1); if (sc >= b.join - 1e-9) { b.legs = [{ x: S.bay.x, z: S.bay.z }, { yaw: S.bayYaw }]; b.st = 'go_bay2'; } break; }
    case 'go_park': if (legStep(b, dt)) { b.st = 'parked'; b.why = 'its part is done'; } break;
  }
}
/* THE SCOOP: reach into the patch, dig, lift, (wait for the hopper), swing over it, tip. The stone moves at the end of dig and at the end of tip, by the parts model's calls. */
function loaderStep(L, b, dt) {
  const K = L.scoop, sc = scoopOf(L), hp = hopperOf(L), c = L.bots[L.team.carrier], T = C.T, S = L.site; K.t += dt;
  const atBay = c && c.st === 'bay' && hyp(c.x - S.bay.x, c.z - S.bay.z) < .05, reach = hyp(b.x - S.patch.x, b.z - S.patch.z) <= C.REACH && hyp(b.x - S.hop.x, b.z - S.hop.z) <= C.REACH;
  const next = ph => { K.ph = ph; K.t = 0; }; b.working = K.ph !== 'idle' && K.ph !== 'hold';
  switch (K.ph) {
    case 'idle': if (sc.kg === 0 && toDig(L) > 0 && reach) { next('reach'); b.why = 'digging stone from the beach'; } else if (sc.kg > 0) next('hold'); else b.why = toDig(L) > 0 ? 'cannot reach the stone' : 'the stone is loaded'; break;
    case 'reach': if (K.t >= T.reach) next('dig'); break;
    case 'dig': if (K.t >= T.dig) { if (stone(L).taken + RM.SCOOP_KG > C.SHORE_CAP) { L.say = 'The shore is not stripped: no more stone is taken'; next('idle'); break; }
      const r = RM.dig(L.W, b.id, 'beach'); if (r.ok) { note(L, 'dig', r.kg, 'beach', 'scoop', b.id, 'the scoop dug it from the beach patch'); K.last = { type: 'dig', kg: r.kg, n: L.log.length }; next('lift'); } else { K.refused = r.text; next('idle'); } } break;
    case 'lift': if (K.t >= T.lift) next('hold'); break;
    case 'hold': if (atBay && hp.kg + sc.kg <= (L.batch || RM.HOPPER_KG) && hp.kg < toLay(L)) { next('swing'); b.why = 'tipping stone into the hopper'; } else b.why = 'holding a full scoop: waiting for the hopper'; break;
    case 'swing': if (K.t >= T.swing) next('tip'); break;
    case 'tip': if (K.t >= T.tip) { const r = RM.tip(L.W, b.id, L.team.hopperOn); if (r.ok) { note(L, 'tip', r.kg, 'scoop', 'hopper', b.id, 'the scoop tipped it into the hopper'); K.last = { type: 'tip', kg: r.kg, n: L.log.length }; } else K.refused = r.text; next('idle'); } break;
  }
}
/* the drum's axle has moved from b.sd0 to sd: every length of stone whose middle it crossed has had one more pass; at PASSES it is rolled (the parts model's compact: no count changes) */
function rollUnder(L, b, sd) {
  if (b.sd0 !== undefined && b.sd0 !== sd) for (const d of L.drops) { if (L.W.ground[d.i].packed) continue; const m = (d.s0 + d.s1) / 2; if ((m - b.sd0) * (m - sd) <= 0) { d.passes = (d.passes || 0) + 1; d.passAt = L.t;
    if (d.passes >= C.PASSES) { const r = RM.compact(L.W, d.i); if (r.ok) { d.packedAt = L.t; note(L, 'roll', r.kg, 'road', 'road', b.id, 'the drum went over it ' + C.PASSES + ' times'); } } } }
  b.sd0 = sd;
}
const unpacked = L => L.drops.filter(d => !L.W.ground[d.i].packed);
/* the roller works back and forth over the strip between lo and hi (metres along the line, for its drum): it keeps its direction while stone ahead still needs a pass, then turns back.
   eager false (close behind a working spreader): it turns back only when at least SWEEP_MIN of strip behind it needs a pass. Returns true while it moves. */
function sweep(L, b, hi, face, eager, dt) {
  const g = geomOf(L, b.id), sd = b.sc + face * g.drum, need = unpacked(L).map(d => (d.s0 + d.s1) / 2).filter(m => m <= hi + 1e-9); if (!need.length) return false;
  const lo = Math.min.apply(null, need) - .1, top = Math.max.apply(null, need) + .1, ahead = need.some(m => m > sd + 1e-9), behind = need.some(m => m < sd - 1e-9);
  if (!b.dir) b.dir = ahead ? 1 : -1;
  if (b.dir > 0 && !ahead) { if (behind && (eager || sd - lo >= C.SWEEP_MIN)) b.dir = -1; else return false; } else if (b.dir < 0 && !behind) { if (ahead) b.dir = 1; else return false; }
  const nd = b.dir > 0 ? Math.min(Math.min(hi, top), sd + C.V_ROLL * dt) : Math.max(lo, sd - C.V_ROLL * dt); if (nd === sd) { if (b.dir > 0 && behind && (eager || sd - lo >= C.SWEEP_MIN)) b.dir = -1; return false; }
  onLine(L, b, nd - face * g.drum, face); rollUnder(L, b, nd); b.moving = true; b.working = true; return true;
}
function rollerStep(L, b, dt) {
  const S = L.site, g = geomOf(L, b.id), Ln = L.line, isLoader = L.team.loader === b.id, c = L.bots[L.team.carrier], more = toDig(L) > 0 || scoopOf(L).kg > 0 || L.scoop.ph !== 'idle';
  const laying = !laidAll(L); b.working = false;
  switch (b.st) {
    case 'start': if (isLoader) { goTo(L, b, S.stand, S.standYaw); b.st = 'go_stand'; b.why = 'going to the beach to load'; } else { goTo(L, b, ptAt(Ln, -C.WAIT - g.drum), yawAt(Ln, 0)); b.st = 'go_wait'; b.why = 'going to the camp end of the line'; } break;
    case 'go_wait': if (legStep(b, dt)) { onLine(L, b, -C.WAIT - g.drum, 1); b.st = 'follow'; b.sd0 = undefined; b.dir = 1; } break;
    case 'follow': { const lay = c && c.st === 'lay', lim = lay ? Math.min(L.laidTo, c.sc - geomOf(L, c.id).rear - C.GAP) : (laying || !lineFree(L, b.id)) ? L.laidTo - C.HOLD : L.laidTo + .05;
      if (isLoader && more && c && c.st === 'bay') { b.st = 'leave'; b.why = 'going to the beach to load'; break; }
      if (sweep(L, b, lim, 1, !lay, dt)) b.why = 'rolling the stone flat'; else b.why = unpacked(L).length ? 'waiting behind the spreader' : laying ? 'waiting for stone to roll' : 'the road is rolled';
      if (!laying && !unpacked(L).length && L.drops.length) b.st = 'done'; break; }
    case 'leave': { const end = Ln.len + g.drum, sc = Math.min(end, b.sc + C.V_ROLL * dt); b.moving = true; onLine(L, b, sc, 1); rollUnder(L, b, sc + g.drum);   /* along the line to its end, rolling what is laid on the way, then to the patch */
      if (sc >= end - 1e-9) { b.legs = [{ x: S.stand.x, z: S.stand.z }, { yaw: S.standYaw }]; b.st = 'go_stand'; } break; }
    case 'go_stand': if (legStep(b, dt)) { b.st = 'stand'; b.why = 'loading'; } break;
    case 'stand': loaderStep(L, b, dt);
      if (!more && c && c.st === 'parked') { if (!unpacked(L).length) { b.st = 'done'; break; } const s0 = Ln.len + g.drum + .3, p = ptAt(Ln, s0); b.legs = [{ x: p.x, z: p.z }, { yaw: wrap(yawAt(Ln, s0) + PI) }]; b.st = 'to_end'; b.why = 'going to roll the road'; } break;
    case 'to_end': if (legStep(b, dt)) { onLine(L, b, Ln.len + g.drum + .3, -1); b.st = 'backroll'; b.sd0 = undefined; b.dir = -1; } break;
    case 'backroll': if (!unpacked(L).length) { b.st = 'done'; break; } sweep(L, b, Ln.len + .3, -1, true, dt); b.why = 'rolling the stone flat'; break;   /* facing camp: the drum leads on the first pass */
    case 'done': b.why = 'the road is rolled'; break;
  }
}
function crabStep(L, b, dt) {   /* a third robot whose whole job is the scoop */
  const S = L.site; b.working = false;
  switch (b.st) {
    case 'start': goTo(L, b, S.stand, S.standYaw); b.st = 'go_stand'; b.why = 'going to the beach to load'; break;
    case 'go_stand': if (legStep(b, dt)) b.st = 'stand'; break;
    case 'stand': loaderStep(L, b, dt); if (toDig(L) <= 0 && scoopOf(L).kg === 0 && L.scoop.ph === 'idle') { b.st = 'done'; b.why = 'the stone is loaded'; } break;
  }
}
function step1(L, dt) {
  L.t += dt; const tm = L.team;
  for (const id of [tm.carrier, tm.loader, tm.roller]) { const b = L.bots[id]; if (!b || !b.here || b.stepped === L.t) continue; b.stepped = L.t; b.moving = false; if (b.hold > 0) { b.hold -= dt; continue; }
    if (id === tm.carrier) carrierStep(L, b, dt); else if (id === tm.roller) rollerStep(L, b, dt); else crabStep(L, b, dt); }
  RM.stepJoints(L.W, dt);
  const r = L.bots[tm.roller], c = L.bots[tm.carrier], l = L.bots[tm.loader];
  if (r && c && r.st === 'done' && c.st === 'parked' && l.st === 'done' && laidAll(L) && !unpacked(L).length) { L.phase = 'done'; L.doneAt = L.t; }
}
/* advance the job by dt seconds, in steps of at most 1/30 s (the same road at any frame rate) */
function step(L, dt) {
  if (L.phase !== 'working' || !(dt > 0)) { say(L); return L.phase; }
  L.acc = (L.acc || 0) + dt; let guard = 0; while (L.acc >= C.SUB - 1e-9 && L.phase === 'working' && guard++ < 4000) { step1(L, C.SUB); L.acc -= C.SUB; }
  say(L); return L.phase;
}

/* ---------------------------------------------------------------- a robot is gone ---------------------------------------------------------------- */
/* (on a device the picture quality can drop in the middle of the job, and a robot of the team may not be there any more.)
   The loader is gone: what its scoop held falls to the ground where it stood (counted as spilt), the scoop goes to the roller, the roller loads as well as rolls.
   The roller or the carrier is gone: the work stops, in plain words; nothing is lost from the count. */
function lose(L, id) {
  if (L.phase !== 'working' || !L.team) return no('not_now', 'no team is at work'); const tm = L.team, b = L.bots[id]; if (!b) return no('not_team', id + ' is not in the team');
  if (id === tm.roller || id === tm.carrier) { L.phase = 'stopped'; L.why = id === tm.roller ? 'The roller is gone: the road waits for its drum' : 'The robot with the hopper is gone: the road waits'; say(L); return { ok: true, stopped: true }; }
  const sc = scoopOf(L); let spilt = 0; if (sc.kg > 0) { const r = RM.spill(L.W, id); if (r.ok) { spilt = r.kg; note(L, 'spill', r.kg, 'scoop', 'spilt', id, 'the loader was gone: its scoop fell'); L.spillAt = { x: b.x, z: b.z, drop: r.drop }; } }
  const u = RM.unfit(L.W, id, (RM.fittedOf(L.W, id).find(f => f.part === 'scoop') || {}).mount); if (!u.ok) return no(u.why, u.text); const f = RM.place(L.W, tm.roller, 'scoop'); if (!f.ok) { RM.fit(L.W, id, 'wrist', 'scoop'); return no(f.why, 'the roller cannot take the scoop: ' + f.text); }
  delete L.bots[id]; L.lost.push(id); tm.loader = tm.roller; tm.size = 2; tm.kinds.loader = 'roller'; L.scoop = { ph: 'idle', t: 0 }; L.handover = L.t;
  const r = L.bots[tm.roller]; if (r && r.here && (r.st === 'done' || r.st === 'go_wait')) { r.st = 'start'; r.legs = []; }
  say(L); return { ok: true, spilt, loader: tm.roller };
}

/* ---------------------------------------------------------------- what the page says ---------------------------------------------------------------- */
const NAME = id => { const k = RM.kindOf(id) || id; return RM.FRAMES[k] ? RM.FRAMES[k].name : id; };
function say(L) {
  const s = L.line ? L.line.len.toFixed(1) : '0';
  if (L.phase === 'refused') L.say = 'No road yet: ' + L.why;
  else if (L.phase === 'suggested') L.say = 'The robots suggest a road from camp to the jetty, ' + s + ' m. Drag a stake to move it, or approve it.';
  else if (L.phase === 'stopped') L.say = L.why;
  else if (L.phase === 'done') { const t = stone(L); L.say = 'The road is laid and rolled: ' + s + ' m, ' + t.road + ' kg of beach stone.' + (t.hopper ? ' ' + t.hopper + ' kg is left in the hopper.' : ''); }
  else if (L.phase === 'working') { const tm = L.team, B = L.bots, away = [tm.carrier, tm.loader, tm.roller].filter((id, i, a) => a.indexOf(id) === i && !B[id].here);
    if (away.length) L.say = 'Approved. Waiting for the ' + away.map(id => NAME(B[id].kind)).join(' and the ') + ' to finish ' + (away.length > 1 ? 'their' : 'its') + ' other work.';
    else { const c = B[tm.carrier], r = B[tm.roller], l = B[tm.loader], parts = [];
      if (L.scoop.ph !== 'idle' || l.st === 'go_stand') parts.push('the ' + NAME(l.kind) + (l.st === 'go_stand' ? ' goes to the beach' : L.scoop.ph === 'hold' ? ' holds a full scoop' : ' loads with the scoop'));
      if (c.st === 'lay') parts.push('the ' + NAME(c.kind) + ' spreads'); else if (c.st === 'bay') parts.push('the ' + NAME(c.kind) + ' takes stone'); else if (c.st !== 'parked') parts.push('the ' + NAME(c.kind) + ' carries');
      if (r.working && r.st !== 'stand') parts.push('the ' + NAME(r.kind) + ' rolls'); else if (r.st === 'backroll' || r.st === 'to_end') parts.push('the ' + NAME(r.kind) + ' goes to roll');
      const t = parts.join(', '); L.say = t ? t.charAt(0).toUpperCase() + t.slice(1) + '.' : 'The team is at work.'; } }
  return L.say;
}
function stoneLine(L) { const t = stone(L); return 'Stone: beach ' + t.beach + ' kg, scoop ' + t.scoop + ', hopper ' + t.hopper + ', road ' + t.road + (t.rolled ? ' (' + t.rolled + ' rolled)' : '') + (t.spilt ? ', spilt ' + t.spilt : '') + '. In all ' + t.all + ' kg'; }
/* how many of the team are doing their job this moment (the loader with the scoop, the carrier laying or being filled, the roller rolling) */
function busy(L) { if (!L.team) return []; const out = []; for (const id in L.bots) { const b = L.bots[id]; if (b.here && b.working) out.push(id); } return out; }
function progress(L) { const s = stone(L); return { phase: L.phase, len: lenOf(L), need: L.need, laid: L.laidTo, rolledKg: s.rolled, laidKg: s.road, drops: L.drops.length, packed: L.drops.filter(d => L.W.ground[d.i].packed).length, passes: L.drops.reduce((n, d) => n + (d.passes || 0), 0), team: L.team ? L.team.size : 0 }; }

const API = { C, ROLES, makeGround, cellAt, drivable, segClear, routeTo, lineOf, ptAt, yawAt, suggest, checkLine, pickTeam, create, moveStake, approve, arrive, step, lose, stone, audit, say, stoneLine, busy, progress, lenOf, toDig, toLay, laidAll, bayOf, geomOf, RM };
root.LI_LAY_MODEL = API; if (NODE) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
