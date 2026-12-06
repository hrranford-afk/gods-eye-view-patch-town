/* THE CREW (&game=gift&crew=1): several camp robots clear the washed-up junk together and sort it into the four stock heaps. See CREW.md and CREW_AUDIT.md.
   Loaded only with that flag (islands_look.html has one loader line; no flag = this file is never fetched and the default page keeps hash 8d962c0c and 88,790 triangles).
   The logic is the pure model in crew/crew_model.js (tested in plain node, mutants.py) on top of the team carry ledger team/team.js. This file is the page half:
     1  PLACE   a fixed number of junk pieces (24: six of each kind, two of the planks are long beams) on dry shore ground near the yard; an intake pad and the four stock heaps as the sorting yard.
     2  LEND    the camp robots are lent out the same way physical.js lends them (sim state 'task', the page writes x, z, yaw, tmove, twork); a robot with a low battery is given back to the camp routine
              (it walks home and charges there) and taken again when it is full. At rain and at night the page tells the model (setPaused) and the MODEL stops the crew: no new piece, a piece in the
              hand is finished, a beam in the air is carried to the heap, then every robot walks home. The job starts with the robots that are free now; a robot the player gave a job joins when it is free.
     3  DRAW    each piece is an instanced mesh: on the shore, in a robot's arms (the robot's arm joints are posed when its rig has them), on the intake pad, in a team's hold (two robots, one beam), on a heap.
              The heaps ARE the stock heaps of physical.js. ONE list per heap (the model's heap stack) says what lies in which slot: a unit of the game's own stock, or a crew piece by id.
              physical.js draws the game's units in their slots, this file draws the crew's pieces in theirs (root.__crewHeap gives physical.js the list). A piece taken for a build leaves the heap by id.
     4  STOCK   the model's reconcile() adds one to the game's stock for each piece on a heap, once, by id; a piece the stock has no room for (cap 60) stays on its heap, visible, not counted, until
              there is room (and the robots do not bring more to a full heap). When the game spends stock, the top unit of that heap leaves; if it was a crew piece, that piece is marked used.
     5  SAY     one line 'Cleared 7 of 24' and the heaps; when the shore is clear one card offers the build choice (the menu when &menu=1, else the game's own build card).
   HONEST: the arm pose is a posed pair of joints, not a solved reach; the carried piece is attached to the robot's front, not gripped by measured fingers; the team witnesses are the model's own measured
   distances and a walkable() corridor, not 3D contact; the walkable() test is the page's free() (the game's exclusion circles: huts, rocks, sites, and dry ground): a tree that is not in that list does not stop a robot. */
(function (root) {
'use strict';
root.LI_CREW = root.LI_CREW || {};
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('crew') !== '1' || Q0.get('physical') === '0') { root.LI_CREW.attach = function () { return null; }; return; }
const MD = root.LI_CREW_MODEL, TEAM = root.LivingIslands && root.LivingIslands.team;
if (!MD) { root.LI_CREW.attach = function () { return null; }; return; }
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const KINDS = MD.KINDS;
const PIECE_COL = { planks: [0xa88a5c, 0x9a7448, 0xb59868], rope: [0xb19a6b, 0xa68f60, 0xc2ad7c], glass: [0x58b8a4, 0x6fb9a8, 0x4aa38f], metal: [0x8d9291, 0x7b8180, 0x9a6a4a] };   /* the colours physical.js gives its heap pieces (so a piece set on a heap does not change colour) */
const TOTAL = Math.max(8, Math.min(40, parseInt(Q0.get('crewn') || '24', 10) || 24));
let A = null, T = null, J = null;
const S = { on: false, ready: false, started: false, t: 0, errs: [], roles: [], map: [], rel: {}, ord: {}, hud: null, cardShown: false, toasted: {}, view: null, plan: null, calls: 0, arm: {} };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (S.errs.length < 30) S.errs.push(tag + ' ' + e.message); return undefined; } };
const rt = () => { try { return A.li().campstart.rt(); } catch (e) { return null; } };
const simR = () => { const r = rt(); try { return r && r.sim(); } catch (e) { return null; } };
const GV = () => root.LI_GRIP_VIEW && root.LI_GRIP_VIEW.on ? root.LI_GRIP_VIEW : null;   /* &grip=1 (grip_view.js): the pieces are gripped by tools, see grip/GRIP.md; without the flag this is null */
const PHYS = () => root.LI_PHYS && root.LI_PHYS.page && root.LI_PHYS.core ? root.LI_PHYS : null;
const gy = (x, z) => A.groundY(x, z);
function hashI(k, salt) { let h = Math.imul(k | 0, 374761393) + Math.imul(salt | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

/* ---------------------------------------------------------------- the place: junk field, intake pad, heaps ---------------------------------------------------------------- */
/* where a robot may put its feet: dry enough, and clear of trees, rocks and camp pieces by half a metre. ONE test for the plan, the walking and the beam's corridor. */
/* THE GROUND MAP (mover/mover.js): the ONE authority for where a robot body may be. The crew model routes and steps on it, the tool layer moves bodies through the model's moveBody, working places are chosen from it.
   FOOT: half sizes of the drawn bodies in metres, measured on the page at the robots' node scale FOOT_K (a page that draws them at another scale scales the footprints with it). */
const MV = root.LI_MOVER || null, FOOT = { family: { across: .79, along: 1.17 }, roller: { across: .73, along: 1.58 }, crab: { across: 1.43, along: 1.24 } }, FOOT_K = 2.08;
let GR = null, _sol = null, _solT = -9;
const footScale = () => { if (S.fk) return S.fk; try { const n = rt().node(0); if (n && n.scale.x > 0) S.fk = n.scale.x / FOOT_K; } catch (e) { /* no node yet */ } return S.fk || 1; };
/* every solid thing a robot body may not touch: what the page built (its exclusion circles, less the half metre of building room they carry), the yard's own things (sheds with their door lanes, piles, bench, stores, lamp post),
   and robots that are not the crew's (switched off, or on a job the player gave). Read again twice a second. */
function solidsNow() {
  if (_sol && Math.abs(S.t - _solT) < .5) return _sol;
  const out = [], sim = simR(), PH = PHYS(), L = PH ? SOFT(() => PH.page.layout(), 'layout') : null, YP = sim && sim.YP, ap = YP && YP.apron; let ex = [];
  try { ex = (A.solids && A.solids()) || []; } catch (e) { ex = []; }
  for (const c of ex) { if (c.own || (c.r === 8.5 && ap && hyp(c.x - ap.x, c.z - ap.z) < 6)) continue; out.push({ x: c.x, z: c.z, r: Math.max(.3, c.r - .5), kind: 'built', name: c.name || 'something built' }); }
  if (YP) { YP.bays.forEach(b => out.push({ x: b.x, z: b.z, r: .95, kind: 'bay', name: 'a robot shed', lane: { x: b.fx, z: b.fz } })); (YP.piles || []).forEach(p => out.push({ x: p.x, z: p.z, r: .55, kind: 'pile', name: 'a pile' })); if (YP.bench) out.push({ x: YP.bench.x, z: YP.bench.z, r: .8, kind: 'bench', name: 'the workbench' }); }
  if (L) { (L.stores || []).forEach((q, i) => out.push({ x: q.x, z: q.z, r: .9, kind: 'store', name: 'the ' + (KINDS[i] || 'stock') + ' pile' })); if (L.post) out.push({ x: L.post.x, z: L.post.z, r: .3, kind: 'post', name: 'the lamp post' }); }
  if (sim) sim.robots.forEach((q, i) => { if (q.state === 'bay' || !(deadBot(q) || (S.started && !S.map.some(m => m.i === i)))) return; out.push({ x: q.x, z: q.z, r: GR ? GR.kind(q.kind).body : .65, kind: 'robot', name: 'a robot' }); });
  _sol = out; _solT = S.t; return out;
}
/* the ground's height, remembered on a quarter-metre grid (the land does not change; the sea does, and is asked every time): the map is asked many thousand times a second */
const _H = new Map(), Hq = (x, z) => { const i = Math.round(x * 4), j = Math.round(z * 4), k = i * 100003 + j; let h = _H.get(k); if (h === undefined) { h = A.H(i / 4, j / 4); if (_H.size > 400000) _H.clear(); _H.set(k, h); } return h; };
/* THE WALL (4 December, see GIFT_ONE_MOVER.md): with the true footprints the yard as it is laid out (stores 3 m apart, sheds 2 m apart, the lamp post by the pad) has no legal working places for the widest robot at several heaps,
   so the job does not finish. Until the yard is laid out for real bodies the map is asked for with &mover=1; without it the crew walks on the page's old ground test (every other rule of this pass is on either way). */
const MOVER_ON = Q0.get('mover') === '1';
/* without &mover=1 the SAME mover runs on the page's old ground test with bodies of no size (robots 1.3 m apart, as before): working places from the ring at the arm's distance, named refusals and the tool layer's moves all go through it */
let _lw = null; const oldWalk = (x, z) => { if (!_lw) { const Y = rt().yard(), LCmp = root.LI_CAMP, inYard = (x, z) => { try { return LCmp.rectDist(Y, x, z) < 1.5; } catch (e) { return false; } }; _lw = (x, z) => A.H(x, z) > A.tide() + .3 && (A.free(x, z, .5) || inYard(x, z)); } return _lw(x, z); };
function ground() { if (!GR && MV && A && !MOVER_ON) GR = MV.create({ H: (x, z) => oldWalk(x, z) ? 1 : -1, sea: () => 0, dry: 0, kinds: {}, seaName: 'ground it may not stand on' }), GR.plain = true; if (!GR && MV && A) GR = MV.create({ H: Hq, sea: () => A.tide(), solids: solidsNow, kinds: FOOT, dry: .3, scale: footScale }); return GR; }
/* how far from a thing a robot of this kind stands to work on it, and which side it works on: the tool layer's own numbers (&grip=1), else the body's front a little short of the thing */
const reachOf = kind => { const g = GV(), q = g && g.reachOf ? g.reachOf(kind, footScale() * FOOT_K) : null; if (q) return q; const f = ground().kind(kind); return { dist: (f.along || .9) + .3, turn: 0 }; };
const crewKinds = sim => Array.from(new Set(sim.robots.slice(0, 4).filter(q => !deadBot(q)).map(q => q.kind)));
const panelOf = sr => sr.panel === undefined ? 1 : sr.panel;   /* THE HOOK for broken and upgraded solar panels: 1 = whole, 0 = broken, more = better. Nothing sets it yet. */
const daylight = () => !sheltered();
function mkWalk(r) {
  { const G0 = MOVER_ON ? ground() : null, sim = simR(); if (G0 && sim) { const ks = crewKinds(sim), big = ks.slice().sort((p, q) => G0.kind(q).r - G0.kind(p).r)[0], walk = (x, z) => G0.ok(big, x, z);   /* the plan lays things out on ground the WIDEST robot of the crew can drive on */ walk.inYard = () => false; return walk; } }
  const Y = r.yard(), LCmp = root.LI_CAMP, inYard = (x, z) => { try { return LCmp.rectDist(Y, x, z) < 1.5; } catch (e) { return false; } };   /* the yard rectangle is an exclusion for the page's pieces, but it is where the robots live: they walk through it */
  const walk = (x, z) => A.H(x, z) > A.tide() + .3 && (A.free(x, z, .5) || inYard(x, z));
  walk.inYard = inYard; return walk;
}
function plan(nRobots) {
  const r = rt(), sim = simR(), PH = PHYS(); if (!r || !sim || !PH || !r.ready()) { S.why = 'camp or physical not ready'; return null; }
  const L = PH.page.layout(); if (!L || !L.stores) { S.why = 'no physical layout'; return null; }
  const C = A.C(), tan = C.W.camp.rt, hy = Math.atan2(tan[0], tan[1]) + 1.57, YP = sim.YP, ap = YP.apron, tide = A.tide(), seed = (A.seed() >>> 0) || 1;
  const dry = (x, z) => A.H(x, z) > 1.1 && A.H(x, z) < 4.6;
  const walk = mkWalk(r), inYard = walk.inYard;
  /* ONE test of the ground for the plan and for the walking (walk, half a metre clear): a place is used only when the model's own route finder finds a legal way to it from the apron,
     and a beam only where the model's own corridor measure (the one the carry is judged by) is clear all the way to the planks heap */
  const G0 = MOVER_ON ? ground() : null, crewK = [], memo = {}; if (G0) for (const k of crewKinds(sim)) { const q = reachOf(k); crewK.push({ kind: k, dist: q.dist, turn: q.turn }); for (const b in (q.by || {})) crewK.push({ kind: k, dist: q.by[b].dist, turn: q.by[b].turn, square: true }); }
  const RJ = { t: 0, walkable: walk, box: { x0: ap.x - 60, x1: ap.x + 60, z0: ap.z - 60, z1: ap.z + 60 } }, flood = G0 ? MD.reachSet(walk, ap, RJ.box) : null, reach = (x, z) => flood ? flood(x, z) : walk(x, z) && !!MD.route(RJ, ap.x, ap.z, x, z),   /* with the map: one flood from the apron instead of a route per place */
    canWork = (x, z) => MD.workable(G0, crewK, { x, z }, ap, RJ.box, memo), clearOf = (x, z, m) => A.H(x, z) > tide + .3 && solidsNow().every(c => hyp(c.x - x, c.z - z) > c.r + m),   /* with the map: a place is used only when every kind of robot in the crew has a legal working place at it */
    roomy = (x, z) => !!G0 || [0, 1, 2, 3, 4, 5, 6, 7].every(q => walk(x + Math.sin(q * Math.PI / 4) * .35, z + Math.cos(q * Math.PI / 4) * .35));   /* a standing place has open ground all round it (not a pocket at the edge of the yard) */
  const heaps = {}, _t0 = performance.now(); S.planT = [];
  KINDS.forEach((k, i) => {
    const st = L.stores[i]; let best = null, bs = 1e9;
    for (let a = 0; a < 16; a++) { const ang = a * Math.PI / 8, d0 = Math.atan2(ap.x - st.x, ap.z - st.z); const off = Math.abs(((ang - d0 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); const sx = st.x + Math.sin(ang) * 1.7, sz = st.z + Math.cos(ang) * 1.7; if (G0 ? !canWork(st.x + Math.sin(ang) * 1.0, st.z + Math.cos(ang) * 1.0) : !reach(sx, sz)) continue; const sc = off + (hyp(sx - ap.x, sz - ap.z)) * .01 + (roomy(sx, sz) ? 0 : 10); if (sc < bs) { bs = sc; best = { x: sx, z: sz }; } }
    heaps[k] = { x: st.x, z: st.z, yaw: hy, stand: best || { x: st.x + (ap.x - st.x) * .2, z: st.z + (ap.z - st.z) * .2 }, via: [] };
  });
  S.planT.push(Math.round(performance.now() - _t0));
  /* the intake pad: a row of slots on the apron side of the heaps (each slot a low pallet), the row across the way from the apron to the heaps */
  const cx = KINDS.reduce((s, k) => s + heaps[k].x, 0) / 4, cz = KINDS.reduce((s, k) => s + heaps[k].z, 0) / 4, dx = cx - ap.x, dz = cz - ap.z, dd = hyp(dx, dz) || 1, ux = dx / dd, uz = dz / dd;
  let intake = null, ibest = 1e9;
  const ring = (c0x, c0z, r0, r1) => { for (let rr = r0; rr <= r1; rr += 1) for (let a = 0; a < 24; a++) {
    const ang = a * Math.PI / 12, rx = Math.sin(ang), rz = Math.cos(ang), bx = c0x + rx * rr, bz = c0z + rz * rr, slots = [];
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 2.2, x = bx - rz * o, z = bz + rx * o, st = { x: x - rx * 1.2, z: z - rz * 1.2 };
      if ((G0 ? clearOf(x, z, .6) : walk(x, z) && walk(st.x, st.z)) && dry(x, z) && KINDS.every(k => hyp(x - heaps[k].x, z - heaps[k].z) > 2.7 && hyp(st.x - heaps[k].x, st.z - heaps[k].z) > 1.9) && YP.bays.every(b => hyp(x - b.x, z - b.z) > 3.0) && (!G0 || canWork(x, z))) slots.push({ x, z, stand: st, via: [] }); }
    if (slots.length >= 3) { const sc = (4 - slots.length) * 20 + hyp(bx - ap.x, bz - ap.z) * .5 + hyp(bx - cx, bz - cz) * .5; if (sc < ibest) { ibest = sc; intake = slots; } }
  } };
  ring(ap.x, ap.z, 4.5, 11); ring(cx, cz, 3.5, 9);
  S.planT.push(Math.round(performance.now() - _t0));
  if (!intake) { S.why = 'no room for the intake pad'; return null; }
  /* the junk field: dry ground above the highest tide near the yard, a clear straight way from the apron, spread out */
  const taken = [], pts = []; intake.forEach(s => taken.push([s.x, s.z, 2.5])); KINDS.forEach(k => taken.push([heaps[k].x, heaps[k].z, 2.8])); YP.bays.forEach(b => taken.push([b.x, b.z, 2.5]));
  const ok = (x, z, minGap) => A.H(x, z) > 1.05 && A.H(x, z) < 3.6 && A.free(x, z, .9) && walk(x, z) && taken.every(t => hyp(x - t[0], z - t[1]) > t[2] && minGap !== undefined) && pts.every(p => hyp(x - p.x, z - p.z) > minGap) && reach(x, z);
  const cand = []; for (let rr = 6; rr <= 36; rr += 1) for (let a = 0; a < 72; a++) { const ang = a * Math.PI / 36 + hashI(a, seed) * .05, x = ap.x + Math.sin(ang) * rr, z = ap.z + Math.cos(ang) * rr; cand.push({ x, z, rr, h: hashI(a * 31 + (rr * 10 | 0), seed) }); }
  cand.sort((p, q) => (p.rr + p.h * 7) - (q.rr + q.h * 7));
  const kinds = []; for (let i = 0; i < TOTAL; i++) kinds.push(KINDS[i % 4]);
  /* the two long beams first: a straight, wide way to the planks heap */
  const junk = [], nLong = TOTAL >= 12 && nRobots >= 2 ? 2 : 0, ph = heaps.planks;   /* a long timber needs two robots: with one robot none is laid out (start() says so) */
  for (const c of cand) { if (junk.filter(p => p.long).length >= nLong) break; if (hyp(c.x - ph.x, c.z - ph.z) < 7 || !ok(c.x, c.z, 4) || MD.beamWay(walk, c, ph, !!G0) < 3) continue; const yaw = Math.atan2(ph.x - c.x, ph.z - c.z), id = 'j' + String(junk.length + 1).padStart(2, '0'); pts.push(c); junk.push({ id, kind: 'planks', x: c.x, z: c.z, yaw, long: true, via: [] }); }
  S.planT.push(Math.round(performance.now() - _t0));
  let guard = 0; for (const c of cand) { if (junk.length >= TOTAL) break; if (!ok(c.x, c.z, 1.9)) continue; guard++; const longN = junk.filter(p => p.long).length; const want = (function () { const cnt = {}; junk.forEach(p => { cnt[p.kind] = (cnt[p.kind] || 0) + 1; }); const tgt = TOTAL / 4; let best = 'planks', bn = 1e9; KINDS.forEach(k => { const n = cnt[k] || 0; if (n < tgt && n < bn) { bn = n; best = k; } }); return best; })(); const id = 'j' + String(junk.length + 1).padStart(2, '0'); pts.push(c); junk.push({ id, kind: want, x: c.x, z: c.z, yaw: hashI(junk.length, seed + 5) * 6.28, long: false, via: [] }); }
  if (junk.length < Math.min(TOTAL, 12)) { S.why = 'only ' + junk.length + ' junk places found'; return null; }
  S.planT.push(Math.round(performance.now() - _t0));
  S.why = 'ok ' + junk.length;
  const bays = YP.bays;
  return { junk, heaps, intake, apron: { x: ap.x, z: ap.z }, hy, walk, bays };
}
/* ---------------------------------------------------------------- the crew ---------------------------------------------------------------- */
/* the roles are fixed for the camp's robots (up to four): the camp's sorter sorts (else the last one), the others haul. A robot keeps its role whenever it joins. */
function chooseRoles(sim) {
  const n = Math.min(sim.robots.length, 4); if (n < 1) return [];
  const out = []; for (let i = 0; i < n; i++) out.push({ i, kind: sim.robots[i].kind, role: sim.robots[i].role, crew: 'hauler' });
  if (n >= 2) { let si = out.findIndex(q => q.role === 'sorter'); if (si < 0) si = n - 1; out[si].crew = 'sorter'; }
  return out;
}
/* a robot the player gave a hauling job is the player's: the crew does not take it */
/* &level=1: the opening seeds two carriers with a job (gift_day.js EASY.jobs) before the player has touched anything. That seed is the game's, not the player's choice, so the crew may take those two robots at once; a job the player sets (anything but the seed) is still the player's. */
const LV1 = Q0.get('level') === '1', LV1_SEED = ['planks', 'metal', null];
/* only the UNTOUCHED seed is exempt: any order the player gives (gift_day.js giveOrder calls ordered(i)), even one equal to the seed, is theirs for good and is saved with the job */
const playerJob = i => { try { const j = (A.S().jobs || [])[i]; return !!j && !(LV1 && A.S().easy && j === LV1_SEED[i] && !S.ord[i]); } catch (e) { return false; } };
/* a robot with a named fault (the tutorial carrier with a dead battery) is nobody's worker: it is never lent, sent or taken back, and one that becomes so is released */
const deadBot = s => !!s && !!s.fault;   /* the game's own named fault (gift_day.js sets r.fault; the opening's stalled carrier has fault 'battery' and is off). A robot that is merely not switched on yet has no fault and is the crew's to use, as before. */
/* THE FIRST REAL ROAD (road_lay.js, only with &road=1; without it LI_ROADLAY is not there and nothing changes): a robot the owner's approved road team wants is called away from the crew the
   same way a robot with a player's job is (it finishes what it holds, walks home, and is not taken back while the road wants it) */
const roadJob = i => { try { return !!((root.LI_ROADLAY && root.LI_ROADLAY.wants && root.LI_ROADLAY.wants(i)) || (root.LI_GARDEN && root.LI_GARDEN.wants && root.LI_GARDEN.wants(i))); } catch (e) { return false; } };   /* (the garden plot, &garden=1, asks the same way) */
const freeNow = (sim, i) => { const s = sim.robots[i]; return !!s && !deadBot(s) && s.state === 'bay' && !s.load && !playerJob(i) && !roadJob(i); };
/* &level=1 (&crew=1): a new player must SEE the crew at work within ten seconds, with no tap. At the start of the job a robot that is out on the camp's round with nothing in its hands counts as free too (it is lent from where it stands, as a robot in its bay is); without this the job started with the one robot that sat in its bay charging, the sorter, and no hauler for a minute or more. Only the start, only level 1. */
const freeAtStart = (sim, i) => freeNow(sim, i) || (LV1 && !!sim.robots[i] && !deadBot(sim.robots[i]) && (sim.robots[i].state === 'out' || sim.robots[i].state === 'work' || sim.robots[i].state === 'home') && !sim.robots[i].load && !playerJob(i));
const botOf = (sim, q) => { const s = sim.robots[q.i], bay = sim.YP.bays[s.bay]; return { id: 'r' + q.i, role: q.crew, kind: s.kind, x: s.x, z: s.z, yaw: s.yaw, v: s.v, charge: s.charge, bay: { x: bay.x, z: bay.z, fx: bay.fx, fz: bay.fz, yaw: bay.yaw } }; };
const COUNT = ['No', 'One', 'Two', 'Three', 'Four'];
/* ---- save and load (the job survives a reload: the pieces with their ids and places, the heaps, what was already added to the game's stock) ----
   Written together with the game's own save (gift_day.js save() calls save() here; a credit to the stock calls the game's save), so the two never tell different stories. Its own key. */
const SKEY = 'li.gift.day1.crew';
function save() {
  if (!S.started || !J || !A.saveOk || !A.saveOk()) return false;
  try { const pl = S.plan; localStorage.setItem(SKEY, JSON.stringify({ v: 1, seed: A.seed() >>> 0, model: MD.snapshot(J), plan: { junk: pl.junk, heaps: pl.heaps, intake: pl.intake, apron: pl.apron, hy: pl.hy }, map: S.map, rel: S.rel, ord: S.ord })); S.savedAt = S.t; return true; } catch (e) { return false; }
}
function readSaved() {
  if (!A.saveOk || !A.saveOk()) return null; let t = null; try { t = localStorage.getItem(SKEY); } catch (e) { return null; } if (!t) return null;
  if (!A.fromSave || !A.fromSave()) return null;   /* the game did not load its save (a new game, or a ?stage= page): its stock is new, so the old clearing job is not this game's. It is not read; the next save writes both anew, together. */
  try { const o = JSON.parse(t); if (!o || o.v !== 1 || !o.model || !o.plan || !Array.isArray(o.map)) throw new Error('not a crew save'); if (o.seed !== (A.seed() >>> 0)) { localStorage.removeItem(SKEY); return null; }   /* another island: not this game's job */
    return o; } catch (e) { return { bad: e.message }; }
}
function restoreFrom(sv) {
  const sim = simR(), r = rt(), walk = mkWalk(r), num = v => typeof v === 'number' && isFinite(v), pl = sv.plan;
  if (!KINDS.every(k => pl.heaps && pl.heaps[k] && num(pl.heaps[k].x) && num(pl.heaps[k].z)) || !Array.isArray(pl.intake) || !Array.isArray(pl.junk) || !pl.apron || !num(pl.hy)) throw new Error('the saved yard is damaged');
  const j = MD.restore(sv.model, { walkable: walk, ground: ground(), team: TEAM || null, external: true });   /* throws on damaged data: every field checked, the pieces must be the ones placed, the full audit must pass */
  for (const m of sv.map) if (!m || !sim.robots[m.i] || m.id !== 'r' + m.i || !MD.robotOf(j, m.id)) throw new Error('the saved crew names a robot that is not here');
  for (const m of sv.map) { const mr = MD.robotOf(j, m.id); mr.kind = sim.robots[m.i].kind; const q = reachOf(mr.kind); MD.setReach(j, m.id, q.dist, q.turn, q.by); }
  j.toolSets = false;   /* the grip layer is not started on a restored job: the model sets pieces back itself */
  J = j; S.plan = { junk: pl.junk, heaps: pl.heaps, intake: pl.intake, apron: pl.apron, hy: pl.hy, walk, bays: sim.YP.bays };
  S.map = sv.map.map(m => ({ i: m.i, id: m.id, crew: m.crew })); S.rel = Object.assign({}, sv.rel || {}); S.ord = Object.assign({}, sv.ord || {}); S.roles = chooseRoles(sim); S.started = true; S.t = 0; S.restored = true;
  root.__crewHeap = heapList;
  /* the robots stand where they stood when the job was saved (a robot that was charging at its bay is left with the camp routine) */
  for (const m of S.map) { const sr = sim.robots[m.i], mr = MD.robotOf(J, m.id); if (S.rel[m.id] || ((mr.state === 'recharge' || mr.state === 'home') && mr.parked)) { S.rel[m.id] = true; continue; } lend(sr); sr.x = mr.x; sr.z = mr.z; sr.yaw = mr.yaw; }
  for (const m of S.map) { const sr = sim.robots[m.i], mr = MD.robotOf(J, m.id); if (sr && mr) sr.charge = mr.charge; }   /* the camp does not save its batteries: a robot the game's own routine held at its 30 percent cap before the crew was loaded would otherwise hand that to the model (driveRobots copies the camp's charge into the model every tick) and the whole crew would go to charge */
  buildViews(); buildHud(); if (J.done) S.cardShown = true;   /* the clear card was already shown before the reload */
  return true;
}
function start() {
  if (S.started) return true; if (S.broken) return false; const sim = simR(), r = rt(); if (!sim || !r) return false;
  if (S.saved === undefined) S.saved = readSaved();
  if (S.saved) {
    /* a saved job is carried on, never laid out again (laying it out again would put pieces back on the shore that are already in the stock) */
    if (!r.ready()) return false;
    let okR = false; if (!S.saved.bad) try { okR = restoreFrom(S.saved); } catch (e) { S.saved.bad = e.message; }
    if (!okR) { S.broken = true; S.why = 'the saved clearing job could not be read (' + S.saved.bad + '): the crew does not start again, so no piece is counted twice'; SOFT(() => A.toast('The saved clearing job could not be read. The crew will not lay the pieces out again, so nothing is counted twice.', 9000), 'toast'); return false; }
    SOFT(() => A.toast(J.done ? 'The shore is clear: the crew finished before.' : 'The robots carry on clearing the shore where they stopped.', 6000), 'toast');
    return true;
  }
  const roles = chooseRoles(sim); if (!roles.length) return false;
  /* START WITH THE ROBOTS THAT ARE FREE NOW (in their bays, no load, no job from the player). The others join when they are free (joinLate). A flat battery is no reason to wait: it charges in its bay first. */
  const free = roles.filter(q => freeAtStart(sim, q.i)); if (!free.length) { S.why = 'no robot is free yet'; return false; }
  const pl = S.plan || (S.plan = plan(roles.length)); if (!pl) return false;
  J = MD.create({ apron: pl.apron, junk: pl.junk, heaps: pl.heaps, intake: pl.intake, robots: free.map(q => botOf(sim, q)), walkable: pl.walk, ground: ground(), team: TEAM || null, external: true });
  if (GR) for (const r of J.robots) { const q = reachOf(r.kind); MD.setReach(J, r.id, q.dist, q.turn, q.by); }
  _sol = null;
  S.roles = roles; S.map = free.map(q => ({ i: q.i, id: 'r' + q.i, crew: q.crew }));
  MD.reconcile(J, GAME);   /* the heaps start with the game's own stock in them, so the cap is known before the first piece is claimed */
  S.started = true; S.t = 0;
  root.__crewHeap = heapList;
  buildViews(); buildHud(); if (GV()) { J.toolSets = true; SOFT(() => GV().begin({ A, T, J, S, MD }), 'grip'); }   /* with the grip layer a set-back is done by the tool: the model waits for it */
  const busy = roles.length - free.length, beams = pl.junk.filter(p => p.long).length;
  SOFT(() => A.toast((busy ? COUNT[free.length] + (free.length === 1 ? ' robot is' : ' robots are') + ' free and ' + (free.length === 1 ? 'starts' : 'start') + ' clearing the shore. ' + (busy === 1 ? 'The other one joins' : 'The others join') + ' when ' + (busy === 1 ? 'its' : 'their') + ' own job is done.'
    : 'The robots are clearing the shore: haulers carry, the sorter stacks' + (beams ? ', two robots lift the long timber together.' : '.')) + (roles.length < 2 ? ' One robot cannot lift a long timber, so none is laid out.' : ''), 8000), 'toast');
  if (Q0.get('crewcam') !== '0') SOFT(() => { const c = pl.intake[1] || pl.intake[0]; const mx = (c.x + pl.apron.x) / 2, mz = (c.z + pl.apron.z) / 2; A.focus(mx, mz, 40, undefined, .62); }, 'cam');
  return true;
}
const has = i => !!(S.started && J && S.map.some(m => m.i === i && !(MD.robotOf(J, m.id) || {}).leave));
/* ---------------------------------------------------------------- driving the camp robots ---------------------------------------------------------------- */
function lend(sr) { sr.tsun = false; sr.state = 'task'; sr.timer = 0; sr.since = 0; sr.tmove = false; sr.twork = false; sr.tstall = false; sr.path = null; sr.why = null; sr.at = 'at the sorting yard'; }
/* a robot that was busy when the job started joins when it is free; the player is told */
function joinLate(sim) {
  for (const q of S.roles) { if (S.map.some(m => m.i === q.i) || !freeNow(sim, q.i)) continue;
    MD.addRobot(J, botOf(sim, q)); S.map.push({ i: q.i, id: 'r' + q.i, crew: q.crew }); _sol = null; if (GR) { const w = reachOf(sim.robots[q.i].kind); MD.setReach(J, 'r' + q.i, w.dist, w.turn, w.by); }
    SOFT(() => A.toast('Another robot is free now and joins the crew as a ' + q.crew + '.', 5000), 'toast'); }
}
function driveRobots(dt) {
  const sim = simR(); if (!sim) return; const shelter = sheltered();
  MD.setPaused(J, !!shelter, shelter); J.daylight = !shelter;   /* SHELTER: the model stops the crew (no new piece, finish what is held, walk home) */
  joinLate(sim);
  { const dj = sim.robots.slice(0, 4).find((q, i) => deadBot(q) && !S.map.some(m => m.i === i)); J.mendHint = dj ? 'mend the ' + dj.kind : null; }   /* the plain fix named on the end line when a long timber waits for a second robot */
  for (const m of S.map) {
    const sr = sim.robots[m.i], mr = MD.robotOf(J, m.id); if (!sr || !mr) continue;
    const dead = deadBot(sr), road = roadJob(m.i), job = playerJob(m.i) || dead || road; MD.setDead(J, m.id, dead);   /* a dead robot is treated like one with another job: it is called away, never rejoined */
    if (job && !mr.leave) { MD.leave(J, m.id); if (!dead && !road) SOFT(() => A.toast('You gave a crew robot another job: it finishes what it holds, then leaves the crew.', 6000), 'toast'); }
    else if (!job && mr.leave && !mr.dead) MD.leave(J, m.id, false);
    if (mr.state === 'recharge' || mr.state === 'home') {
      if (!mr.parked) { if (sr.state !== 'task') lend(sr); sr.tsun = false; sr.x = mr.x; sr.z = mr.z; sr.yaw = GV() ? GV().yaw(m.id, mr.yaw, dt) : mr.yaw; sr.tmove = !!mr.moving; sr.twork = false; sr.tstall = false; sr.why = null; mr.charge = sr.charge; continue; }   /* walks home on the model's own path (separation kept) */
      /* parked at its bay: given back to the camp routine, which charges it (or sends it on the player's job); taken again when it is charged, the shelter is over and it has no other job */
      if (!S.rel[m.id]) { S.rel[m.id] = true; if (sr.state === 'task') { const bay = sim.YP.bays[sr.bay]; sr.state = 'bay'; sr.timer = 2; sr.tmove = false; sr.twork = false; sr.x = bay.x; sr.z = bay.z; if (!GV()) sr.yaw = bay.yaw; sr.moving = false; sr.since = 0; } }   /* it is already at its bay: put it on the charging post, no second walk through the yard */
      mr.x = sr.x; mr.z = sr.z; mr.yaw = sr.yaw; mr.charge = sr.charge; mr.moving = false;
      if (S.rel[m.id] && sr.state === 'bay' && !sr.load && !shelter && !mr.leave && !dead && sr.charge >= (mr.state === 'recharge' ? .8 : MD.C.JOIN) && MD.rejoin(J, m.id, sr.x, sr.z, sr.yaw, sr.charge)) { S.rel[m.id] = false; lend(sr); }
      continue;
    }
    if (dead && sr.state !== 'task') continue;   /* never lend a dead robot */
    if (dead && !mr.piece) { sr.state = 'bay'; sr.tmove = false; sr.twork = false; sr.timer = 1e6; continue; }   /* one that went dead while lent stops where it is and is the camp's again (the model froze it) */
    if (sr.state !== 'task') { if (sr.state === 'bay' || (!job && (sr.state === 'out' || sr.state === 'home' || sr.state === 'sort'))) lend(sr); else continue; }
    sr.x = mr.x; sr.z = mr.z; sr.yaw = GV() ? GV().yaw(m.id, mr.yaw, dt) : mr.yaw; sr.tmove = !!mr.moving; sr.twork = !!mr.working; sr.tstall = false;
    sr.why = mr.why && /^waiting/.test(mr.why) ? 'wait_player' : null;
    sr.tsun = mr.state === 'sun'; sr.tsunRate = sr.tsun && MV ? MV.sunRate(panelOf(sr), !shelter) : 0;   /* low and away from its bay: it stands and its own panel charges it (camp_start.js, the lent-out branch) */
    mr.charge = sr.charge;
  }
}
/* the reason to shelter in one plain word ('' = no shelter) */
function sheltered() { try { const w = A.weather(); return w === 'storm' ? 'storm' : (w === 'rain' || w === 'showers') ? 'rain' : A.isNight() ? 'night' : ''; } catch (e) { return ''; } }
/* THE STOCK. The model's reconcile() is the one place a crew piece is added to the game's stock (once, by id) and the one place a spent unit leaves a heap. */
const GAME = { stock: k => (A.stock()[k] || 0), add: k => { const b = A.stock()[k] || 0; A.addStock(k, 1, { cause: 'robot_heap', who: heapRobot(k) }); return (A.stock()[k] || 0) === b + 1; }, get cap() { return A.stockCap ? A.stockCap() : 60; } };
/* WHERE IT WENT: the robot that set the piece the model is about to count (its own log row 'set', for the first piece of this heap not yet counted: the order reconcile() uses) */
function heapRobot(k) { try { const e = J.heaps[k].stack.find(x => x !== 0 && !MD.pieceOf(J, x).credited); for (let n = J.log.length - 1; n >= 0; n--) if (J.log[n].type === 'set' && J.log[n].piece === e) return 'robot ' + J.log[n].robot; } catch (x) { /* unknown robot: the line says 'a robot' */ } return null; }
function creditStock() {
  const ch = MD.reconcile(J, GAME);
  if (ch || S.t - (S.savedAt || 0) > 5) { S.savedAt = S.t; if (!(A.save && A.save())) save(); }   /* the game's save and the crew's save are written in the same breath (the game's save() calls ours) */
}
/* what lies in which slot of a heap, for physical.js (it draws the game's own units, in their slots) */
function heapList(k) { return J ? MD.heapView(J, k) : null; }
/* ---------------------------------------------------------------- the picture ---------------------------------------------------------------- */
function mat(col, o) { return new T.MeshStandardMaterial(Object.assign({ color: new T.Color(col).convertSRGBToLinear(), roughness: .85, metalness: .02, flatShading: true }, o || {})); }
function inst(geo, m, n, shadow) { const im = new T.InstancedMesh(geo, m, n); im.frustumCulled = false; im.castShadow = !!shadow; im.receiveShadow = true; im.setColorAt(0, new T.Color(1, 1, 1)); im.count = 0; return im; }
let _q, _e, _m, _s, _p, _c;
function setI(im, i, x, y, z, sx, sy, sz, ry, rx, rz, col) { _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m); if (col !== undefined) { _c.setHex(col).convertSRGBToLinear(); im.setColorAt(i, _c); } }
function buildViews() {
  if (S.view) return; _q = new T.Quaternion(); _e = new T.Euler(); _m = new T.Matrix4(); _s = new T.Vector3(); _p = new T.Vector3(); _c = new T.Color();
  const g = new T.Group(); g.name = 'crew'; A.groot().add(g);
  const geos = { planks: new T.BoxGeometry(1.4, .08, .2), rope: new T.TorusGeometry(.2, .07, 5, 8), glass: new T.CylinderGeometry(.09, .09, .32, 6), metal: new T.CylinderGeometry(.24, .24, .44, 8) };
  const V = S.view = { g, im: {}, beams: null, pads: null };
  for (const k of KINDS) { V.im[k] = inst(geos[k], mat(0xffffff), 48, true); g.add(V.im[k]); }
  V.beams = inst(new T.BoxGeometry(3.0, .12, .24), mat(0xffffff), 8, true); g.add(V.beams);
  V.pads = inst(new T.BoxGeometry(1.7, .1, 1.0), mat(0x6b5a44), 8, false); g.add(V.pads); V.pads.count = J.intake.length;   /* a low pallet under every intake slot, so the pad reads as a place */
  J.intake.forEach((s, i) => { setI(V.pads, i, s.x, gy(s.x, s.z) + .02, s.z, 1, 1, 1, S.plan.hy, 0, 0, 0x6b5a44); }); V.pads.instanceMatrix.needsUpdate = true; if (V.pads.instanceColor) V.pads.instanceColor.needsUpdate = true;
}
const hold = (r, h) => ({ x: r.x + Math.sin(r.yaw) * .42, z: r.z + Math.cos(r.yaw) * .42, y: gy(r.x, r.z) + h });
function drawPieces() {
  const V = S.view, PH = PHYS(); if (!V || !PH) return; const cnt = {}, core = PH.core, cap = PH.page.heapCap ? PH.page.heapCap() : core.HEAP_CAP, hy = S.plan.hy, cy = Math.cos(hy), sy = Math.sin(hy);   /* the cap is physical.js's own (30, 20 or 10 by tier) */
  KINDS.forEach(k => { cnt[k] = 0; }); let nb = 0;
  const hv = {}; KINDS.forEach(k => { hv[k] = MD.heapView(J, k); });   /* slot of every crew piece on a heap, by id (the model's heap stack) */
  const gv = GV();
  for (const p of J.pieces) {
    if (gv && gv.draws(p)) continue;
    const pl = p.place.split(':')[0], k = p.kind; if (pl === 'used') continue;   /* taken for a build: it left the heap in a robot's hands (physical.js) */
    let x = p.x, z = p.z, y = 0, yaw = p.yaw || 0, rx = 0, rz = 0, sc = [1, 1, 1], col = PIECE_COL[k][p.id.charCodeAt(2) % 3];
    if (pl === 'shore' || pl === 'intake') { y = gy(x, z) + (k === 'planks' ? .06 : k === 'rope' ? .14 : k === 'glass' ? .1 : .24); if (pl === 'intake') y += .1; if (k === 'glass') rz = Math.PI / 2; }
    else if (pl === 'hand') { const r = MD.robotOf(J, p.place.slice(5)), h = hold(r, .95); x = h.x; z = h.z; y = h.y; yaw = r.yaw + Math.PI / 2; if (k === 'glass') rz = Math.PI / 2; if (k === 'rope') rx = 0; }
    else if (pl === 'team') { const T0 = J.teams.find(t => t.piece === p.id), rf = MD.robotOf(J, T0.front), rr = MD.robotOf(J, T0.rear); x = (rf.x + rr.x) / 2 - T0.n.x * 1.25; z = (rf.z + rr.z) / 2 - T0.n.z * 1.25; yaw = Math.atan2(T0.d.x, T0.d.z); const g0 = gy(x, z); y = g0 + .09 + p.lift * .9; }
    else if (pl === 'heap') {
      const si = hv[k].at[p.id]; if (si === undefined || si >= cap) continue;   /* above the cap the heap is drawn as a bigger pile, not as more pieces (physical.js's rule) */
      const ki = KINDS.indexOf(k), base = PH.page.layout().stores[ki], slot = core.heapSlot(k, si), gH = gy(base.x, base.z), hs = core.heapScale(hv[k].x.length, cap), lx = slot.x * hs, lz = slot.z * hs;
      x = base.x + lx * cy + lz * sy; z = base.z - lx * sy + lz * cy; y = gH + slot.y * hs + (p.long ? .08 : 0); yaw = hy + slot.yaw; if (k === 'glass') { rz = Math.PI / 2 + slot.tilt; }
    }
    if (p.long) { setI(V.beams, nb, x, y + .06, z, 1, 1, 1, (pl === 'team' ? yaw : (pl === 'heap' ? yaw : yaw)) - Math.PI / 2, 0, 0, 0x9a7448); nb++; continue; }
    const im = V.im[k]; setI(im, cnt[k], x, y, z, 1, 1, 1, yaw, rx, rz, col); cnt[k]++;
  }
  for (const k of KINDS) { V.im[k].count = cnt[k]; V.im[k].instanceMatrix.needsUpdate = true; if (V.im[k].instanceColor) V.im[k].instanceColor.needsUpdate = true; }
  V.beams.count = nb; V.beams.instanceMatrix.needsUpdate = true; if (V.beams.instanceColor) V.beams.instanceColor.needsUpdate = true;
}
/* the robot's arm: the joints of the robot's own rig (arm_base, arm_mid, arm_tip) are posed, when it has them: rest, reach (down and out), carry (raised and in), lower */
const ARMQ = { rest: [0, 0, 0], reach: [.9, -1.1, -.4], carry: [.35, -.6, -.2], lower: [.7, -.9, -.3] };
function poseArms(dt) {
  const r0 = rt(); if (!r0 || !r0.nodes) return;
  for (const m of S.map) {
    const nd = r0.nodes(m.i), mr = MD.robotOf(J, m.id); if (!nd || !mr) continue; if (GV() && GV().drives(m.id)) continue;
    const b = nd.arm_base || nd.arm_1 || null, mid = nd.arm_mid || null, tip = nd.arm_tip || null; if (!b && !mid && !tip) { S.arm[m.id] = null; continue; }
    const st = S.arm[m.id] || (S.arm[m.id] = { q: [0, 0, 0], rest: null }); if (!st.rest) st.rest = [b, mid, tip].map(n => n ? n.rotation.x : 0);
    const goal = ARMQ[mr.arm] || ARMQ.rest;
    for (let i = 0; i < 3; i++) { const d = goal[i] - st.q[i], mx = 2.2 * dt; st.q[i] += Math.abs(d) <= mx ? d : Math.sign(d) * mx; const n = [b, mid, tip][i]; if (n) { n.rotation.order = 'YXZ'; n.rotation.x = st.rest[i] + st.q[i]; } }
  }
}
/* ---------------------------------------------------------------- the words ---------------------------------------------------------------- */
function buildHud() {
  if (S.hud) return; const el = document.createElement('div'); el.id = 'crew-hud'; el.setAttribute('aria-live', 'polite');
  el.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:40;background:rgba(32,28,22,.78);color:#f3ead4;font:600 15px/1.35 system-ui,sans-serif;padding:7px 14px;border-radius:12px;border:1px solid rgba(255,235,190,.35);pointer-events:none;text-align:center;max-width:92vw';
  el.innerHTML = '<div id="crew-line" style="font-size:17px"></div><div id="crew-heaps" style="font-weight:500;font-size:13px;opacity:.9"></div><div id="crew-who" style="font-weight:500;font-size:13px;opacity:.85"></div><div id="crew-robots" style="font-weight:500;font-size:13px;opacity:.85"></div><div id="crew-notes" style="font-weight:600;font-size:14px;color:#ffd98a"></div>';
  (A.root() || document.body).appendChild(el); S.hud = el;
  /* PLAYERS do not see the panel above: it is a developer tool (&dev=1). It stays in the page, hidden, so the tests and __crew.hud/text read the same words. The grip caption (&grip=1) is a developer tool too.
     For players there is one short plain line, in the goal hint's own style, only when something worth saying happens; it fades after a few seconds. No robot ids, no measurements. */
  if (!HUD_DEV) { el.style.display = 'none'; const st = document.createElement('style'); st.textContent = '#grip-cap{display:none !important}'; document.head.appendChild(st); }
  const sy = document.createElement('div'); sy.id = 'crew-say'; sy.setAttribute('aria-live', 'polite');
  sy.style.cssText = 'position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:40;background:rgba(246,239,224,.94);color:#2a2118;font:700 22px/1.3 Georgia,serif;padding:12px 22px;border-radius:14px;border:2px solid rgba(120,100,70,.5);box-shadow:0 3px 14px rgba(0,0,0,.3);pointer-events:none;text-align:center;max-width:min(560px,calc(100vw - 420px));min-width:0;opacity:0;transition:opacity .6s';
  (A.root() || document.body).appendChild(sy); S.say = { el: sy, key: '', until: 0, seen: {} };
}
const HUD_DEV = /[?&]dev=1(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
const SAY_S = 8;   /* seconds a line stays before it fades */
/* the one thing worth saying now, or null: [key, words]. A key is said once (the team lines once per timber). */
function sayNow() {
  if (J.done) return null;   /* the end has its own card */
  if (J.finished) return ['end', MD.line(J)];   /* the job is over with some pieces out of reach: one plain line, said once */
  if (J.paused) return ['pause', 'The robots are sheltering'];
  for (const n of MD.notes(J)) { const m = /^The (\w+) heap is full/.exec(n); if (m) return ['full' + m[1], 'The ' + m[1] + ' pile is full']; }
  const T0 = J.teams.find(t => !t.done);
  if (T0) { const ph = T0.phase; return ph === 'walk' ? [T0.id + 'w', 'Two robots are going to the long timber'] : ph === 'engage' || ph === 'lift' ? [T0.id + 'l', 'Two robots are lifting the long timber'] : ph === 'carry' || ph === 'carry0' ? [T0.id + 'c', 'Two robots are carrying the long timber'] : [T0.id + 's', 'They set the long timber on the pile']; }
  if (J.robots.some(r => r.state === 'to_pick' || r.state === 'pick' || r.state === 'to_drop')) return ['clear', 'The robots are clearing the shore'];
  return null;
}
function sayTick() {
  const y = S.say; if (!y) return; const now = S.t * 1000, w = SOFT(sayNow, 'say') || null;   /* the crew's own clock (game time), not the wall clock */
  if (w && !y.seen[w[0]]) { y.seen[w[0]] = true; y.key = w[0]; y.el.textContent = w[1]; y.el.style.opacity = '1'; y.until = now + SAY_S * 1000; }
  else if (y.until && now > y.until) { y.until = 0; y.el.style.opacity = '0'; }
}
const NAME = { planks: 'Planks', rope: 'Rope', glass: 'Glass', metal: 'Metal' };
const ROLE = m => { const same = S.map.filter(q => q.crew === m.crew); return (m.crew === 'sorter' ? 'Sorter' : 'Hauler') + (same.length > 1 ? ' ' + (same.indexOf(m) + 1) : ''); };
function hudText() {
  const p = MD.progress(J), notes = MD.notes(J).slice();
  return { line: MD.line(J) + (J.done ? ': the shore is clear' : ''), heaps: KINDS.map(k => NAME[k] + ' ' + J.heaps[k].n).join('   '),
    who: 'On the shore ' + p.shore + '.  Being carried ' + p.carried + '.  On the sorting pad ' + p.intake + '.',
    robots: S.map.map(m => ROLE(m) + ': ' + MD.doing(J, MD.robotOf(J, m.id))).join('.   ') + '.', notes: notes.join(' ') };
}
function hudTick() {
  if (!S.hud) return; const t = hudText(), q = id => S.hud.querySelector(id);
  q('#crew-line').textContent = t.line; q('#crew-heaps').textContent = t.heaps; q('#crew-who').textContent = t.who; q('#crew-robots').textContent = t.robots; q('#crew-notes').textContent = t.notes; q('#crew-notes').style.display = t.notes ? '' : 'none';
  S.hud.dataset.line = t.line; sayTick();
}
function clearCard() {
  if (S.cardShown) return; S.cardShown = true;
  SOFT(() => A.toast('The shore is clear. ' + J.pieces.length + ' pieces are sorted onto the heaps. What will you build with them?', 9000), 'toast');
  SOFT(() => {
    const st = A.stock(); const line = KINDS.map(k => NAME[k] + ' ' + (st[k] || 0)).join(', ');
    const c = A.card('crew-clear', '<h2>The shore is clear</h2><p>' + J.pieces.length + ' pieces from the storm are sorted into four heaps by the crew.</p><p><small>' + line + '</small></p><p>You decide what they become.</p>');
    c.appendChild(A.xbtn()); c.appendChild(A.row(A.btn('Choose what to build', () => { A.closeCard(); SOFT(() => A.openBuild(), 'build'); }, 'pri'), A.btn('Later', A.closeCard)));
  }, 'card');
}
/* ---------------------------------------------------------------- tick ---------------------------------------------------------------- */
function tick(dt) {
  if (!S.on) return; dt = clamp(dt, 0, .25); S.t += dt;
  if (!S.started) { if (!S.broken && S.t > 2 && (S.calls++ % 10 === 0) && A.ready()) SOFT(start, 'start'); if (!S.started) return; }
  SOFT(() => { driveRobots(dt); stepModel(dt); if (GV()) GV().tick(dt); }, 'step');
  SOFT(creditStock, 'stock'); SOFT(drawPieces, 'draw'); SOFT(() => poseArms(dt), 'arms'); SOFT(hudTick, 'hud');
  if (J.done && !S.cardShown) clearCard();
}
/* test and picture hook: the same step, run faster (no jump: every step is the one above) */
function stepModel(d) { let t = 0; const h = .1; while (t < d - 1e-9) { const q = Math.min(h, d - t); MD.step(J, q); t += q; } }
function advance(sec) {
  let t = 0;
  while (t < sec - 1e-9) {
    const d = Math.min(.5, sec - t);
    if (!S.started) { if (A.ready()) SOFT(start, 'start'); if (!S.started) { SOFT(() => rt().advance(d), 'adv'); t += d; continue; } }
    SOFT(() => { driveRobots(d); stepModel(d); }, 'step'); SOFT(creditStock, 'stock'); SOFT(() => rt().advance(d), 'adv'); if (GV()) SOFT(() => GV().tick(d, true), 'grip');
    if (J.done && !S.cardShown) clearCard(); t += d;
  }
  SOFT(drawPieces, 'draw'); SOFT(() => poseArms(.1), 'arms'); SOFT(hudTick, 'hud'); return progress();
}
const progress = () => J ? Object.assign({ t: J.t }, MD.progress(J), { stock: Object.assign({}, J.stock), credited: MD.credited(J) }) : null;
function attach(a) { if (A) return api; A = a; T = a.THREE(); S.on = true; return api; }
const api = {
  tick, start, advance, progress, attach, save, SKEY, broken: () => !!S.broken, restored: () => !!S.restored,
  has, holds: i => !!(S.started && J && !J.done && !J.finished && S.map.some(m => m.i === i && !(MD.robotOf(J, m.id) || {}).leave)), ground: () => GR, solids: () => solidsNow().slice(), reachOf,
  model: () => J, plan: () => S.plan && { heaps: S.plan.heaps, intake: S.plan.intake, junk: S.plan.junk.map(p => Object.assign({}, p)), apron: S.plan.apron }, map: () => S.map.slice(),
  ordered: i => { S.ord[i] = true; }, probe: (x, z) => { const Y = rt().yard(); return { H: +A.H(x, z).toFixed(2), free: A.free(x, z, .5), free9: A.free(x, z, .9), tide: A.tide(), rect: root.LI_CAMP.rectDist(Y, x, z) }; },
  started: () => S.started, why: () => S.why || null, planT: () => (S.planT || []).slice(), errs: () => S.errs.slice(), hud: () => S.hud && S.hud.dataset.line, text: () => S.hud && S.hud.textContent, view: () => S.view && { beams: S.view.beams.count, planks: S.view.im.planks.count, rope: S.view.im.rope.count, glass: S.view.im.glass.count, metal: S.view.im.metal.count },
  say: () => S.say && { text: S.say.el.textContent, on: S.say.el.style.opacity === '1', dev: HUD_DEV, panel: !!S.hud && S.hud.style.display !== 'none' }, line: () => J && MD.line(J), words: () => J && hudText(), roles: () => S.roles.slice(), heapList, done: () => !!(J && J.done), log: () => J ? J.log.slice() : [], arm: () => Object.assign({}, S.arm), sheltered, MD
};
root.LI_CREW.page = api; root.LI_CREW.attach = attach; root.__crew = api;
})(typeof window !== 'undefined' ? window : globalThis);
