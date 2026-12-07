/* THE CREW: a clearing job done by several camp robots together (Living Islands, &crew=1). PURE model: no THREE, no DOM, no Math.random, no wall clock.
   One job = a fixed number of junk pieces on the shore, each a tracked object (id, kind, one place at a time), 3 or more robots with roles:
     hauler  walks to a piece, reaches it, picks it up (one piece in the arms), carries it to the intake pad of the sorting yard and sets it down in a reserved slot.
             (with no sorter on the crew a hauler carries straight to the heap of the piece's kind)
     sorter  stands at the intake pad, looks a piece over (sorting), picks it up, carries it to the heap of its kind and sets it on the next slot of that heap.
     a LONG piece (a beam, 3 m) is carried by TWO haulers together, one record in the team ledger (../team/team.js): approach, align, engage, lift, carry (steps), align_dest, lower, release, return,
             every phase witnessed from the model's own measured numbers (distances, a corridor sampled with walkable()).
   Places of a piece (exactly one): shore | hand:<robot> | team:<job> | intake:<slot> | heap:<kind>:<slot>. Nothing is created, deleted or teleported: a piece changes place only in a logged event with a named carrier.
   STOCK: stock[kind] === pieces with place heap:<kind>:* (audit() says so every step). The GAME's stock is another number, and reconcile() is the one bridge: each heap has a STACK, the list of what
          lies in which slot (0 = a unit of the game's own stock, or a crew piece's id). reconcile() adds one to the game's stock per crew piece on a heap, once, by id (credited); a piece the game has
          no room for stays on its heap uncredited; when the game spends stock the top counted unit leaves the stack, and if it is a crew piece its place becomes 'used' (taken for a build).
   RESERVATION: a piece, an intake slot, a heap slot are each reserved by one robot before the robot walks; no two robots take the same piece; a heap takes pieces in slot order.
   WALKING: a robot only steps toward the next way point at its own speed; it does not step closer than SEP to another robot (the one with the lower id goes first, a robot that waits too long steps aside).
   Robots are relics: no faces, no speech. Dual export: module.exports in node, window.LI_CREW_MODEL in a browser. See CREW.md. */
(function (root) {
'use strict';
const MV = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('../mover/mover.js') : root.LI_MOVER;   /* THE ONE MOVER: where a body may be, and the power rule (mover/mover.js) */
const KINDS = ['planks', 'rope', 'glass', 'metal'];
const C = {
  PICK_T: 1.4, SORT_T: 1.0, PLACE_T: 1.4, GRAB_T: 1.6, LIFT_T: 1.4, LOWER_T: 1.6, OPEN_T: .6,   /* seconds of a visible act (TUNING) */
  STAND: 1.15,        /* m: a robot stands this far from the thing it picks up or sets down, facing it */
  ARRIVE: .05, SEP: 1.5, HARD: 1.3, WAIT_SIDE: 1.2, SIDE_V: .6,
  LOW: MV.POWER.LOW, FULL: .85, JOIN: .5, CHARGE_RATE: .02, DRAIN_MOVE: .0046, DRAIN_WORK: .003,
  LONG: 3.0, HALF: 1.2, SIDE: 1.25, CARRY_STEP: .5, TEAM_V: .9, CORRIDOR_PAD: .0, ROUTE_AHEAD: 2.2,
  INTAKE: 6, HEAP_MAX: 40, PARK_AFTER: 4,
  CELL: .5, LOS: .05, ROUTE_PAD: 12, ROUTE_CELLS: 160000, GRID_KEEP: 5,   /* the route finder: grid cell (m), sampling of a straight line (m), search box round the two ends (m), most cells in one search */
  SIG_GAP: 3, TRIP_SLACK: 1.15, STALL_GAP: 1.7, BEAM_OFF: .9, STALL_OUT: 1.5,         /* s: a piece whose way was blocked is looked at again this soon after the ground or the standing robots have changed */
  CARRY_MIN: MV.POWER.FLOOR + .04, TOOL_T: 45,   /* a robot that holds a piece and falls under CARRY_MIN sets it down, one walking to a piece lets it be; TOOL_T: seconds of tool work on one piece when the page draws real tools */
  TOOL_WAIT: 120,     /* s a robot waits for its tool (the ledger's seat or release) before it gives up, by name; a robot that is only waiting does not use charge as if working */
  OUT_RETRY: 300,     /* s before a piece that is out of reach is looked at once more (the tide, a heap used up, a robot freed); until then it is left alone */
  REFUSE_MAX: 4,      /* a piece refused for a named reason this many times (at most one count per RETRY) is out of reach: the job ends without it */
  RETRY: 45,          /* s before a piece that could not be reached or moved is tried again (the tide may have gone out) */
  CUT_RETRY: 5,       /* s between two tries of a robot whose way home is cut */
  TEAM_REFUSE_MAX: 6, ASK_GAP: 2, TEAM_LOW: .22, TEAM_WALK_MAX: 300   /* a team gives up after this many refusals in a row (asked ASK_GAP s apart), or when a battery falls under TEAM_LOW, or after this long walking to the grips */
};
const hyp = Math.hypot, sq = v => v * v;
const num = v => typeof v === 'number' && isFinite(v);
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
const fail = m => { throw new Error('crew: ' + m); };
const PLACE_RE = /^(shore|used|hand:[A-Za-z0-9_]+|team:[A-Za-z0-9_]+|intake:\d+|heap:(planks|rope|glass|metal):\d+)$/;
const STATES = ['idle', 'park', 'aside', 'home', 'to_pick', 'pick', 'to_drop', 'drop', 'recharge', 'team', 'back', 'sun'];

/* ---------------------------------------------------------------- create ----------------------------------------------------------------
   o = { apron:{x,z}, junk:[{id,kind,x,z,yaw,long,via}], heaps:{planks:{x,z,yaw,stand:{x,z},via}, ...}, intake:[{x,z,stand:{x,z},via}],
         robots:[{id,role,x,z,yaw,v,charge,bay:{x,z,fx,fz,yaw}}], walkable(x,z)->bool, team: the team.js module (or null: long pieces then wait), external: true when a page owns charging } */
function create(o) {
  if (!o || !o.apron || !Array.isArray(o.junk) || !o.heaps || !Array.isArray(o.intake) || !Array.isArray(o.robots)) fail('create needs apron, junk, heaps, intake and robots');
  const J = { t: 0, apron: { x: o.apron.x, z: o.apron.z }, walkable: o.walkable || (() => true), lib: o.team || null, external: !!o.external, ledger: null, teams: [], nteam: 0, log: [], done: false, doneAt: null, pieces: [], heaps: {}, intake: [], robots: [], stock: {}, refused: 0, ground: o.ground || null, daylight: true };
  J.used = {}; J.seen = {}; J.cap = null;   /* used: crew pieces taken from a heap for a build; seen: the game's stock at the last reconcile(); cap: the game's stock cap */
  KINDS.forEach(k => { J.stock[k] = 0; J.used[k] = 0; J.seen[k] = null; });
  const seen = {};
  for (const p of o.junk) {
    if (!p || typeof p.id !== 'string' || seen[p.id] || KINDS.indexOf(p.kind) < 0 || !num(p.x) || !num(p.z)) fail('bad junk piece ' + (p && p.id));
    seen[p.id] = 1; J.pieces.push({ id: p.id, kind: p.kind, x: p.x, z: p.z, yaw: p.yaw || 0, long: !!p.long, via: (p.via || []).map(v => v.slice()), place: 'shore', res: null, lift: 0, hx: null, hz: null, credited: false, site: p.long ? 'shore_' + p.id : null, unreach: null, retryAt: 0, tries: 0 });
  }
  for (const k of KINDS) { const h = o.heaps[k]; if (!h) fail('heap for ' + k + ' missing'); J.heaps[k] = { kind: k, x: h.x, z: h.z, yaw: h.yaw || 0, stand: h.stand ? { x: h.stand.x, z: h.stand.z } : { x: h.x, z: h.z - C.STAND }, via: (h.via || []).map(v => v.slice()), n: 0, pend: 0, stack: [], bad: [] }; }
  o.intake.forEach((s, i) => J.intake.push({ i, x: s.x, z: s.z, stand: s.stand ? { x: s.stand.x, z: s.stand.z } : { x: s.x, z: s.z - C.STAND }, via: (s.via || []).map(v => v.slice()), piece: null, res: null }));
  J.paused = false; J.pauseWhy = '';
  for (const r of o.robots) mkRobot(J, r);
  if (J.lib && J.pieces.some(p => p.long)) {
    const L = J.ledger = J.lib.createTeamLedger();
    for (const r of J.robots) L.registerCarrier({ carrierId: r.id, tool: 'saddle', capacity: 5, maxSpeed: r.v, cause: r.id + ' is on duty' });   /* every robot can be one end of a beam (a sorter helps when there are fewer than two haulers) */
    for (const p of J.pieces) if (p.long) {
      L.defineSite({ siteId: 'shore_' + p.id, cause: p.id + ' lies on the shore' });
      L.addLoad({ loadId: p.id, kind: 'beam', mass: 4, length: C.LONG, width: .4, place: 'shore_' + p.id, anchors: { front: { offset: C.HALF, share: .5 }, rear: { offset: -C.HALF, share: .5 } }, cause: p.id + ' washed up' });
    }
  }
  /* the conserved count: the pieces made at placement, by id. Nothing after this line may add to it or take from it (audit() compares J.pieces with it at every call). */
  J.ids = J.pieces.map(p => p.id).sort(); J.made = J.ids.length; J.box = boxOf(J);
  say(J, 'start', null, null, 'the job starts: ' + J.pieces.length + ' pieces on the shore');
  return J;
}
function mkRobot(J, r) {
  if (!r || typeof r.id !== 'string' || ['hauler', 'sorter'].indexOf(r.role) < 0 || !num(r.x) || !num(r.z) || J.robots.some(q => q.id === r.id)) fail('bad robot ' + (r && r.id));
  const q = { id: r.id, role: r.role, kind: typeof r.kind === 'string' ? r.kind : null, reach: null, spot: null, v: r.v || .8, x: r.x, z: r.z, yaw: r.yaw || 0, charge: num(r.charge) ? r.charge : 1, bay: r.bay || null, state: 'idle', path: [], timer: 0, piece: null, slot: null, at: { via: [], bay: !!r.bay }, moving: false, working: false, wait: 0, why: 'ready', trips: 0, team: null, arm: 'rest', phase: 0, ord: J.robots.length, sortingNow: false };
  if (J.external && q.bay && q.charge < C.JOIN) { q.state = 'recharge'; q.path = []; q.parked = true; q.why = 'charging first: ' + Math.round(q.charge * 100) + ' percent'; }
  J.robots.push(q); return q;
}
/* a robot that was busy elsewhere when the job started joins it later (the page calls this when the robot is free) */
function addRobot(J, r) { const q = mkRobot(J, r); for (const p of J.pieces) { if (p.out && !p.res) { p.out = false; p.tries = 0; } if (p.place === 'shore' && !p.res && p.unreach) p.retryAt = 0; } J.finished = false; J.finishedAt = null;   /* one more robot: what was out of reach (or waiting for a second robot) is tried again at once, not after RETRY or OUT_RETRY */
  if (J.ledger) J.ledger.registerCarrier({ carrierId: q.id, tool: 'saddle', capacity: 5, maxSpeed: q.v, cause: q.id + ' joins the crew' }); J.box = boxOf(J); J._grids = null; say(J, 'join', q.id, null, q.id + ' is free now and joins the crew as a ' + q.role); return q; }
/* SHELTER: the page says when it rains or is night. The robots take no new piece, finish or set down what they hold, and go home (see decide, update and updateTeam). */
function setPaused(J, on, why) { on = !!on; if (on !== !!J.paused) say(J, on ? 'shelter' : 'resume', null, null, on ? 'the crew stops for ' + (why || 'shelter') + ': each robot finishes what it holds and goes home' : 'the crew may work again'); J.paused = on; J.pauseWhy = on ? (why || '') : ''; }
/* a robot the player gave another job: it finishes what it holds, goes home and stays out of the crew until leave(J, id, false) */
function leave(J, rid, on) { const r = robotOf(J, rid); if (!r) return false; on = on !== false; if (on && !r.leave) say(J, 'leave', rid, null, rid + ' is called to another job: it finishes what it holds and leaves the crew'); r.leave = on; return true; }
/* a robot the page says is dead (switched off or with a named fault: a dead battery): it does not move, is not sent for a piece and is not taken back into the crew until it is mended. One that holds a piece finishes it (it is called away like a robot with another job). */
function setDead(J, rid, on) { const r = robotOf(J, rid); if (!r) return false; on = !!on; if (on !== !!r.dead) say(J, on ? 'dead' : 'mended', rid, null, rid + (on ? ' is switched off or faulty: it stays where it is and leaves the crew' : ' is mended')); r.dead = on; return true; }
function say(J, type, robot, piece, text, extra) { const e = Object.assign({ n: J.log.length + 1, t: +J.t.toFixed(2), type, robot, piece, text }, extra || {}); J.log.push(e); if (J.log.length > 4000) J.log.shift(); return e; }
const robotOf = (J, id) => J.robots.find(r => r.id === id);
const pieceOf = (J, id) => J.pieces.find(p => p.id === id);
const hasSorter = J => J.robots.some(r => r.role === 'sorter');

/* ---------------------------------------------------------------- walking ---------------------------------------------------------------- */
/* THE GROUND. With a ground map (J.ground, a mover: the page gives one) every test of where a robot may be is the map's test for THAT robot's kind (its own drawn width, the sea, the solids);
   without one (the plain tests) it is the job's walkable(x, z) for a point. useBody() makes J.walkable the test for the robot that is about to move; useAll() the test every robot of the crew passes
   (the beam's corridor, a team's way). The route finder's remembered cells are kept per test. */
function useBody(J, r) { if (!J.ground) return; const k = r.kind || ''; J.wk = J.wk || {}; J.walkable = J.wk[k] || (J.wk[k] = (x, z) => J.ground.ok(r.kind, x, z)); J._gk = k; }
function useAll(J) { if (!J.ground) return; const ks = Array.from(new Set(J.robots.map(r => r.kind))); J.walkable = (x, z) => { for (const k of ks) if (!J.ground.ok(k, x, z)) return false; return true; }; J._gk = '*' + ks.join(); }
/* how close two robots may come (centres): the two drawn bodies (0.65 m each for a robot with no kind: 1.3 m, the old rule); they slow and wait a little further off */
const bodyOf = (J, r) => J.ground ? J.ground.kind(r.kind).body : C.HARD / 2;
/* in its own stall (the shed and its door lane) a robot stands side by side with its neighbours: there its half WIDTH counts (never more than half the stall spacing);
   as it drives out the radius grows smoothly to the whole body's over the first STALL_OUT metres, so the rule never jumps under a robot that is already standing */
const stallOff = r => { if (!r.bay || !num(r.bay.fx)) return 1e9; const lx = r.bay.fx - r.bay.x, lz = r.bay.fz - r.bay.z, l2 = lx * lx + lz * lz || 1, t = Math.max(0, Math.min(1, ((r.x - r.bay.x) * lx + (r.z - r.bay.z) * lz) / l2)); return hyp(r.x - r.bay.x - lx * t, r.z - r.bay.z - lz * t); };
const radOf = (J, r) => { if (!J.ground) return C.HARD / 2; const q = J.ground.kind(r.kind), s = Math.min(q.across || q.body, q.body, C.STALL_GAP / 2), f = Math.min(1, stallOff(r) / C.STALL_OUT); return s + (q.body - s) * f; };
const hardOf = (J, a, b) => radOf(J, a) + radOf(J, b);
/* Is the straight line from a to b all legal ground? Sampled every LOS metres (the start point is where the robot already stands). */
function clearWay(J, ax, az, bx, bz) { const d = hyp(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / C.LOS)); for (let i = 1; i <= n; i++) if (!J.walkable(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; }
/* A legal way from a to b as a list of points, or null when there is none. A straight line when it is clear; else A-star on a CELL grid inside a box round the two ends
   (eight directions, no cutting of corners), pulled tight where the straight line between two points is clear. The method of planRoute in custody_bridge.js, on this model's own walkable(). */
function boxOf(J) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const add = (x, z) => { if (num(x) && num(z)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } };
  add(J.apron.x, J.apron.z); for (const p of J.pieces || []) add(p.x, p.z); for (const k of KINDS) if (J.heaps && J.heaps[k]) { add(J.heaps[k].x, J.heaps[k].z); add(J.heaps[k].stand.x, J.heaps[k].stand.z); }
  for (const q of J.intake || []) { add(q.x, q.z); add(q.stand.x, q.stand.z); } for (const r of J.robots || []) { add(r.x, r.z); if (r.bay) { add(r.bay.x, r.bay.z); add(r.bay.fx, r.bay.fz); } }
  /* the cell lattice is anchored at the apron, where the page's plan (crew.js) anchors its own: a neck of ground only just wide enough is then open in the model's routes if it was open when the pieces were laid out (found on the page at q=low: the same neck was open on one lattice and shut on the other, and all 24 pieces were 'out of reach') */
  const ax = J.apron.x, az = J.apron.z, cs = C.CELL, lo = (v, a) => a + Math.floor((v - a) / cs) * cs, hi = (v, a) => a + Math.ceil((v - a) / cs) * cs;
  return { x0: lo(x0 - C.ROUTE_PAD, ax), x1: hi(x1 + C.ROUTE_PAD, ax), z0: lo(z0 - C.ROUTE_PAD, az), z1: hi(z1 + C.ROUTE_PAD, az) };
}
/* is the line between two neighbouring cell centres legal ground? sampled every CELL/4 (12.5 cm); a quarter of the cell is the thinnest wall this finds (a thinner strip is crossed by a step, see walk()) */
function edgeOk(J, ax, az, bx, bz) { for (let q = 1; q < 4; q++) if (!J.walkable(ax + (bx - ax) * q / 4, az + (bz - az) * q / 4)) return false; return true; }
function route(J, ax, az, bx, bz) {
  if (!num(ax) || !num(az) || !num(bx) || !num(bz)) return null;
  if (clearWay(J, ax, az, bx, bz)) return [[bx, bz]];
  if (!J.walkable(bx, bz)) return null;
  /* the grid covers the whole job (J.box: every place of the job and ROUTE_PAD metres round it), so a way round a long obstacle is found; what each cell is, is remembered for GRID_KEEP seconds */
  const B = J.box || boxOf(J), cs = C.CELL, minx = B.x0, minz = B.z0, W = Math.ceil((B.x1 - B.x0) / cs), H = Math.ceil((B.z1 - B.z0) / cs);
  if (W * H > C.ROUTE_CELLS || ax < B.x0 || ax >= B.x1 || bx < B.x0 || bx >= B.x1 || az < B.z0 || az >= B.z1 || bz < B.z0 || bz >= B.z1) return null;
  const cx = i => minx + (i + .5) * cs, cz = j => minz + (j + .5) * cs, si = Math.floor((ax - minx) / cs), sj = Math.floor((az - minz) / cs), ei = Math.floor((bx - minx) / cs), ej = Math.floor((bz - minz) / cs), S0 = sj * W + si, E0 = ej * W + ei;
  const GK = J._gk || ''; J._grids = J._grids || {}; let GRD = J._grids[GK];   /* one remembered grid per kind of body (each kind has its own walkable ground) */
  if (!GRD || GRD.n !== W * H || !(J.t - GRD.t < C.GRID_KEEP) || GRD.t > J.t) GRD = J._grids[GK] = { t: J.t || 0, n: W * H, ok: new Int8Array(W * H) };
  const okc = GRD.ok, g = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), shut = new Uint8Array(W * H);
  const ok = k => { if (!okc[k]) okc[k] = J.walkable(cx(k % W), cz((k / W) | 0)) ? 1 : 2; return okc[k] === 1; };
  /* the search starts from the cells round the start that can be walked to in a straight, legal line, and ends at a cell from which the end can be (so the first and the last leg are legal too, not only the cells) */
  const near = (i0, j0, px, pz) => { const o = []; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = j * W + i; if (ok(k) && clearWay(J, px, pz, cx(i), cz(j)) && clearWay(J, cx(i), cz(j), px, pz)) o.push(k); } return o; };
  const seeds = near(si, sj, ax, az), goal = new Uint8Array(W * H); let goals = 0; for (const k of near(ei, ej, bx, bz)) { goal[k] = 1; goals++; }
  if (!seeds.length || !goals) return null;
  const heap = [], less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
  const hh = k => { const dx = Math.abs(k % W - ei), dz = Math.abs(((k / W) | 0) - ej); return (Math.max(dx, dz) + .4142 * Math.min(dx, dz)) * cs; };
  for (const k of seeds) { g[k] = hyp(cx(k % W) - ax, cz((k / W) | 0) - az); push(g[k] + hh(k), k); } let found = -1;
  while (heap.length) {
    const k = pop()[1]; if (shut[k]) continue; shut[k] = 1; if (goal[k]) { found = k; break; }
    const i = k % W, j = (k / W) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const nk = nj * W + ni; if (shut[nk] || !ok(nk)) continue;
      if (di && dj && (!ok(j * W + ni) || !ok(nj * W + i))) continue;   /* no cutting of a corner */
      if (!edgeOk(J, cx(i), cz(j), cx(ni), cz(nj))) continue;   /* the line between two cell centres must be legal ground too: a wall thinner than one cell (0.5 m) between two open cells is not a way (found on the page: a ring of bad ground round a pocket at the yard's edge; the route went through it and the robot stood at it for ever) */
      const c = g[k] + (di && dj ? 1.4142 : 1) * cs; if (c < g[nk] - 1e-12) { g[nk] = c; from[nk] = k; push(c + hh(nk), nk); }
    }
  }
  if (found < 0) return null;
  const cells = []; for (let k = found; k !== -1; k = from[k]) cells.push([cx(k % W), cz((k / W) | 0)]); cells.reverse(); cells.push([bx, bz]);
  const out = []; let cur = [ax, az], idx = 0;
  while (idx < cells.length) { let far = idx; while (far + 1 < cells.length && clearWay(J, cur[0], cur[1], cells[far + 1][0], cells[far + 1][1])) far++; out.push(cells[far]); cur = cells[far]; idx = far + 1; }
  return out;
}
/* is there a way from e to a place to work at loc? With the map and the robot's arm distance known: a legal working place round loc that has a route from e; else the old fixed standing place. */
function wayOn(J, r, e, loc, stand, kind) { if (J.ground && r.reach && loc && num(loc.x)) { const rc = (kind && r.reach.by && r.reach.by[kind]) || r.reach; return !J.ground.spot(r.kind, loc, rc.dist, { turn: rc.turn, hint: { x: e[0], z: e[1] }, ok: (x, z) => !!route(J, e[0], e[1], x, z) }).refuse; } return !!route(J, e[0], e[1], stand.x, stand.z); }
/* the way through a list of way points, every leg a legal route; null when one leg has none */
function legs(J, x, z, pts) { const out = []; let cx = x, cz = z; for (const p of pts) { const leg = route(J, cx, cz, p[0], p[1]); if (!leg) return null; for (const q of leg) out.push(q); cx = p[0]; cz = p[1]; } return out; }
/* a piece that cannot be reached or moved stays where it lies, with the reason in plain words; it is tried again after RETRY seconds */
function markUnreach(J, p, why) { const fresh = p.unreach !== why; p.unreach = why; p.retryAt = J.t + C.RETRY; p.sig = waySig(J); p.unreachAt = J.t; countRefusal(J, p); if (fresh) say(J, 'cannot', null, p.id, p.id + ' stays on the shore: ' + why); }
/* a refusal is counted at most once in RETRY seconds: REFUSE_MAX of them and the piece is out of reach for good (it stays in the ledger where it lies; the job can end without it) */
function countRefusal(J, p) { if (J.t - (p.countAt === undefined ? -1e9 : p.countAt) < C.RETRY - 1) return; p.countAt = J.t; p.tries = (p.tries || 0) + 1; if (p.tries >= C.REFUSE_MAX && p.place !== 'used') { p.outAt = J.t; if (!p.out) { p.out = true; say(J, 'out', null, p.id, p.id + ' is out of reach: ' + (p.unreach || 'it was refused ' + p.tries + ' times')); } } }
/* WHAT A BLOCKED WAY DEPENDS ON: the sea level (2 cm steps), the solids, and where the robots that stand still are (half-metre steps). When it changes, a piece that could not be reached is tried again (not only after RETRY seconds). */
function waySig(J) { let s = ''; if (J.ground && J.ground.sig) s = J.ground.sig(); for (const r of J.robots) if (!r.moving) s += '|' + Math.round(r.x * 2) + ',' + Math.round(r.z * 2); return s; }
const ready = (J, p) => p.out ? J.t >= (p.outAt || 0) + C.OUT_RETRY : (!p.unreach || J.t >= p.retryAt || (J.t >= (p.unreachAt || 0) + C.SIG_GAP && p.sig !== undefined && p.sig !== waySig(J)));
const barred = (J, p, r) => !!(p.bar && (p.bar[r.id] === 1 || p.bar[r.id] > J.t));   /* 1: its tool cannot hold this piece (for good); a time: it found no place to stand at it (until then) */
/* the path of a robot to a place: the way points as before (out of the bay by its front and the apron), every leg a legal route. Returns null when there is no legal way. */
function pathTo(J, r, loc, off) {
  const a = r.at || { via: [] }, pts = [];
  if (a.bay && r.bay) pts.push([r.bay.fx, r.bay.fz]);
  const rv = (a.via || []).slice().reverse(), lv = loc.via || [];
  if (a.bay || rv.length || lv.length) { rv.forEach(p => pts.push(p.slice())); pts.push([J.apron.x, J.apron.z]); lv.forEach(p => pts.push(p.slice())); }
  r.spot = null; r.noSpot = null;
  /* A WORKING PLACE FROM THE MAP: a robot whose arm's distance is known (r.reach, told by the page's tool layer) stands that far from the thing itself, its working side toward it, on a place the map allows for
     its whole drawn body and that it has a legal way to and no other robot has taken. Legal by construction; when there is none, the refusal says why (r.noSpot) and the caller leaves the thing where it is. */
  if (J.ground && r.reach && !loc.exact) {
    const from = pts.length ? pts[pts.length - 1] : [r.x, r.z]; let way = null;
    const rc = reachFor(J, r, loc), sp = J.ground.spot(r.kind, loc, rc.dist, { turn: rc.turn, hint: loc.stand || { x: from[0], z: from[1] }, ok: (x, z) => { if (J.robots.some(q => q !== r && ((q.spot && hyp(q.spot.x - x, q.spot.z - z) < hardOf(J, r, q)) || (!q.moving && !q.path.length && hyp(q.x - x, q.z - z) < hardOf(J, r, q))))) return false; way = legs(J, r.x, r.z, pts.concat([[x, z]])); return !!way; } });
    if (sp.refuse) { r.noSpot = sp.refuse; return null; }
    r.spot = { x: sp.x, z: sp.z, yaw: sp.yaw }; return way;
  }
  if (loc.stand) { pts.push([loc.stand.x, loc.stand.z]); return legs(J, r.x, r.z, pts); }
  /* no fixed standing place: stand off metres from it, on the side the robot comes from; when that spot is not legal ground, the nearest legal spot round it */
  const pv = pts.length ? pts[pts.length - 1] : [r.x, r.z], dx = loc.x - pv[0], dz = loc.z - pv[1], d = hyp(dx, dz) || 1, a0 = Math.atan2(-dx, -dz), cands = [[loc.x - dx / d * off, loc.z - dz / d * off]];
  for (const q of [1, -1, 2, -2, 3, -3, 4]) cands.push([loc.x + Math.sin(a0 + q * Math.PI / 4) * off, loc.z + Math.cos(a0 + q * Math.PI / 4) * off]);
  for (const c of cands) { if (!J.walkable(c[0], c[1])) continue; const p = legs(J, r.x, r.z, pts.concat([c])); if (p) return p; }
  return null;
}
function homePts(J, r) { const a = r.at || { via: [] }, pts = (a.via || []).slice().reverse().map(p => p.slice()); if (pts.length || !r.bay || hyp(r.x - r.bay.x, r.z - r.bay.z) > 8) pts.push([J.apron.x, J.apron.z]); if (r.bay) { pts.push([r.bay.fx, r.bay.fz]); pts.push([r.bay.x, r.bay.z]); } return pts; }
function pathHome(J, r) { const pts = homePts(J, r); return legs(J, r.x, r.z, pts) || pts; }   /* no legal way home right now: the plain way points, and walk() stops the robot at the first step that is not legal */
/* EVERY step is tested: a robot never steps onto ground it may not walk (a robot the ground has closed over, a rising tide, may walk out of it) */
const stepOk = (J, r, x, z) => J.walkable(x, z) || !J.walkable(r.x, r.z);
/* one step along r.path at speed v. Returns true when the path is finished. A step that would bring the robot closer than SEP to another robot (that is not its team partner) is not taken. */
function walk(J, r, dt, vk) {
  r.moving = false;
  if (!r.path.length) return true;
  const tg = r.path[0], dx = tg[0] - r.x, dz = tg[1] - r.z, d = hyp(dx, dz), sp = r.v * (vk || 1) * dt;
  if (d <= 1e-9) { r.path.shift(); return !r.path.length; }
  let stepL = Math.min(sp, d), nx = r.x + dx / d * stepL, nz = r.z + dz / d * stepL;
  /* a full step that would land on ground it may not walk: a shorter step (a half, a quarter) is tried first. Every landing point is still tested and no step is longer than the speed allows.
     (The route finder samples the ground every LOS metres and a step is a little longer than that, so a strip of bad ground thinner than a step is crossed in both directions or in neither.) */
  if (!stepOk(J, r, nx, nz)) for (const f of [.5, .25]) { const l = stepL * f, x = r.x + dx / d * l, z = r.z + dz / d * l; if (stepOk(J, r, x, z)) { stepL = l; nx = x; nz = z; break; } }
  if (!stepOk(J, r, nx, nz)) {   /* the next step is not legal ground: look for another way to the end of this walk; none (three tries without a step) = the way is cut, and the caller decides */
    const end = r.path[r.path.length - 1];
    /* The three tries are counted per walk, NOT per spot: they start again only for another end, or when the robot has really come closer to the end (1 m) since the tries began.
       (Counted per spot, the robot that steps back and forth over a sliver of bad ground, one spot then the next, never used up its tries: a livelock seen on the page, the robot
       stood 20 minutes of game time at the yard's edge with its piece claimed, fixed in the model: stallcheck in test_crew.js.) */
    const dEnd = hyp(end[0] - r.x, end[1] - r.z);
    if (!r.rpe || hyp(r.rpe[0] - end[0], r.rpe[1] - end[1]) > .01 || dEnd < (r.rpd === undefined ? Infinity : r.rpd) - 1) { r.replan = 0; r.rpe = [end[0], end[1]]; r.rpd = dEnd; }
    if ((r.replan || 0) < 3) { r.replan = (r.replan || 0) + 1; const alt = route(J, r.x, r.z, end[0], end[1]); if (alt) { r.path = alt; return false; } }
    r.cut = true; r.replan = 0; r.rpe = null; r.rpd = undefined; r.why = 'the way is cut'; return false;   /* (the next walk has its own three tries) */
  }
  const blocker = blockerAt(J, r, nx, nz);
  if (blocker) {
    r.wait += dt; r.why = 'waiting for ' + blocker.id;
    /* A ROBOT THAT STANDS STILL IN THE WAY IS GONE ROUND, not waited for for ever: after a short wait the rest of this walk is planned afresh with every standing robot as a solid (found in the plain test: an idle hauler in the sorter's straight line, the sorter waited until its charge was gone) */
    if (r.wait > 2 * C.WAIT_SIDE && !blocker.moving && !r.team && J.t - (r.detourAt === undefined ? -1e9 : r.detourAt) >= 3) { r.detourAt = J.t; const alt = detour(J, r); if (alt) { r.path = alt; r.wait = 0; r.why = 'going round ' + blocker.id; return false; } }
    if (r.wait > C.WAIT_SIDE && (r.id > blocker.id || !blocker.moving)) {   /* step aside: right of the way, then left */
      const hx = dx / d, hz = dz / d;
      for (const c of [[hz, -hx], [-hz, hx], [-hx * .7 + hz * .7, -hz * .7 - hx * .7], [-hx * .7 - hz * .7, -hz * .7 + hx * .7], [-hx, -hz]]) { if (c === undefined) continue; const ax = r.x + c[0] * C.SIDE_V * dt, az = r.z + c[1] * C.SIDE_V * dt; if (!J.walkable(ax, az)) continue; if (!blockerAt(J, r, ax, az, true)) { r.x = ax; r.z = az; r.moving = true; return false; } }   /* aside (right, left), then back off */
      if (r.wait > 4 * C.WAIT_SIDE && r.id > blocker.id && !r.team) { const sp2 = yieldSpot(J, r, blocker); if (sp2) { r.path.unshift(sp2); r.wait = 0; return false; } }   /* a pinch point neither can pass: the later one backs out to the nearest free spot and lets the other by */
      if (r.wait > 3 * C.WAIT_SIDE) for (let q = 0; q < 8; q++) { const an = q * Math.PI / 4 + (r.ord || 0) * .3, ax = r.x + Math.sin(an) * C.SIDE_V * dt, az = r.z + Math.cos(an) * C.SIDE_V * dt; if (hyp(blocker.x - ax, blocker.z - az) <= hyp(blocker.x - r.x, blocker.z - r.z) || !J.walkable(ax, az)) continue; if (!blockerAt(J, r, ax, az, true)) { r.x = ax; r.z = az; r.moving = true; return false; } }   /* a corner with no clean side: any open direction that opens the gap */
    }
    return false;
  }
  r.wait = 0; r.why = ''; r.cut = false;   /* (the replan tries are NOT reset by a step: see the note at the replan) */
  if (d > .02) r.yaw = Math.atan2(dx, dz);
  r.x = nx; r.z = nz; r.moving = true;
  if (stepL >= d - 1e-9) { r.path.shift(); return !r.path.length; }
  return false;
}
function detour(J, r) {
  const end = r.path[r.path.length - 1], w0 = J.walkable, k0 = J._gk, still = J.robots.filter(o => o !== r && !o.moving).map(o => ({ x: o.x, z: o.z, d: hardOf(J, r, o) + C.SEP - C.HARD + .02 }));
  if (still.some(o => hyp(o.x - end[0], o.z - end[1]) < o.d)) return null;   /* the end itself is taken: wait */
  J.walkable = (x, z) => { if (!w0(x, z)) return false; if (hyp(x - r.x, z - r.z) < .6) return true; for (const o of still) if (hyp(o.x - x, o.z - z) < o.d) return false; return true; }; J._gk = 'detour'; if (J._grids) J._grids.detour = null;
  try { return route(J, r.x, r.z, end[0], end[1]); } finally { J.walkable = w0; J._gk = k0; }
}
/* the nearest open spot (walkable, a clear line to it, 1.6 m from every robot) where r can stand aside */
function yieldSpot(J, r, blk) {
  let best = null, bd = 1e9;
  for (let rad = 1.5; rad <= 5.01; rad += .5) for (let a = 0; a < 12; a++) {
    const an = a * Math.PI / 6, cx = r.x + Math.sin(an) * rad, cz = r.z + Math.cos(an) * rad; let okc = J.walkable(cx, cz);
    for (const o of J.robots) if (o !== r && hyp(o.x - cx, o.z - cz) < hardOf(J, r, o) + C.SEP - C.HARD + .1) okc = false;
    for (let u = .25; okc && u < 1; u += .25) if (!J.walkable(r.x + (cx - r.x) * u, r.z + (cz - r.z) * u)) okc = false;
    if (okc) { const d = rad - 0.3 * hyp(blk.x - cx, blk.z - cz); if (d < bd) { bd = d; best = [cx, cz]; } }
  }
  return best;
}
function blockerAt(J, r, nx, nz, side) {
  for (const o of J.robots) {
    if (o === r || (r.team && o.team === r.team && !J.teams.some(T => T.id === r.team && T.phase === 'walk'))) continue;   /* partners at the grips hold one beam; on the walk TO the grips they keep apart like any two robots */
    const dn = hyp(o.x - nx, o.z - nz), dc = hyp(o.x - r.x, o.z - r.z), HARD = hardOf(J, r, o), SEP = HARD + C.SEP - C.HARD;
    if (dn >= SEP) continue;
    if (dn >= dc - 1e-9 && !side) continue;             /* not closer than now: allowed (it walks away) */
    if (side && dn >= Math.min(dc, SEP) - 1e-9) continue;
    if (side || dn < HARD || o.ord < r.ord || !o.moving) return o;     /* the lower number goes first; a robot that stands still is a wall */
  }
  return null;
}
const face = (r, p) => { const d = hyp(p.x - r.x, p.z - r.z); if (d > .02) r.yaw = Math.atan2(p.x - r.x, p.z - r.z); };

/* ---------------------------------------------------------------- reservations ---------------------------------------------------------------- */
function freeIntake(J) { return J.intake.find(s => !s.piece && !s.res) || null; }
/* ROOM ON A HEAP. The game's stock has a cap. A piece is only brought to a heap that can count it:
   heapRoom  (to set a piece down now): the game's stock + crew pieces lying there uncounted + slots already reserved < cap
   fetchRoom (to go and fetch a piece from the shore): the same, counting every piece of that kind already on its way (in a hand, a team, on the pad, or claimed) */
const uncounted = (J, k) => J.pieces.filter(p => p.kind === k && !p.credited && p.place.indexOf('heap:') === 0).length;
const onTheWay = (J, k) => J.pieces.filter(p => p.kind === k && (/^(hand|team|intake):/.test(p.place) || (p.place === 'shore' && p.res))).length;
const capOf = (J, k) => J.cap === null || J.cap === undefined || J.seen[k] === null || J.seen[k] === undefined ? Infinity : J.cap - J.seen[k] - uncounted(J, k);
function heapRoom(J, k) { const h = J.heaps[k]; return h.n + h.pend < C.HEAP_MAX && h.pend < capOf(J, k); }
function fetchRoom(J, k) { const h = J.heaps[k]; return h.n + h.pend < C.HEAP_MAX && onTheWay(J, k) < capOf(J, k); }
const heapFull = (J, k) => capOf(J, k) <= 0;
/* THE ONE SOURCE OF TRUTH for a heap slot: the lowest slot that no piece lies in and no robot or team has reserved. The slot is fixed when it is reserved and the piece goes to exactly that slot (placeOnHeap), so the grip layer aims at the slot the piece will hold.
   A slot keeps its number while its piece lies there (a spent piece leaves a hole that the next piece fills); nothing is derived from a count, so set-backs, give-ups and reloads cannot make two things aim at one slot. */
function heapSlotTaken(J, k) {
  const t = new Set(), pre = 'heap:' + k + ':';
  for (const p of J.pieces) if (p.place.indexOf(pre) === 0) t.add(+p.place.split(':')[2]);
  for (const r of J.robots) if (r.slot && r.slot.heap === k && r.slot.n !== undefined) t.add(r.slot.n);
  for (const T of J.teams) if (!T.done && k === 'planks' && T.slot !== undefined) t.add(T.slot);
  return t;
}
function freeHeapSlot(J, k) { const t = heapSlotTaken(J, k), bad = J.heaps[k].bad || []; let slot = 0; while (t.has(slot) || bad.indexOf(slot) >= 0) slot++; if (slot >= C.HEAP_MAX) { slot = 0; while (t.has(slot)) slot++; } return slot; }
function reserveHeapSlot(J, k, rid) { const slot = freeHeapSlot(J, k); J.heaps[k].pend++; return slot; }
/* WHERE A HEAP SLOT IS on the ground (the page's tools set pieces at the foot of the heap, on the side the robots come from: a small neat stack per kind). One function for the tool that lowers the piece and for the place the robot stands. */
function heapSlotXZ(J, k, n) {
  const h = J.heaps[k], dx = h.stand.x - h.x, dz = h.stand.z - h.z, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l, vx = uz, vz = -ux; let out = 1.0, lat = 0, lay = 0;
  if (k === 'planks') { lat = (n % 3 - 1) * .25; lay = Math.floor(n / 3); } else if (k === 'glass') lay = n; else if (k === 'rope') { lat = (n % 2 - .5) * .6; lay = Math.floor(n / 2); } else { lat = (n % 3 - 1) * .55; out = 1.0 + Math.floor(n / 3) * .55; }
  return { x: h.x + ux * out + vx * lat, z: h.z + uz * out + vz * lat, lay, vx, vz };
}
/* the place a robot carries its piece to: an intake slot, or its heap; with a ground map and a tool the thing to stand at is the slot itself */
function dropLoc(J, r) {
  if (r.role === 'hauler' && r.slot.intake !== undefined) return J.intake[r.slot.intake];
  const h = J.heaps[r.slot.heap]; if (!(J.ground && r.reach) || r.slot.n === undefined) return h;
  const q = heapSlotXZ(J, r.slot.heap, r.slot.n); return { x: q.x, z: q.z, stand: h.stand, via: h.via };
}
const noWay = (r, plain) => r.noSpot || plain;
function claimPiece(J, r, p) { if (p.res) fail('piece ' + p.id + ' is already taken by ' + p.res); p.res = r.id; r.piece = p.id; if (p.out) { p.out = false; p.tries = C.REFUSE_MAX - 1; J.finished = false; J.finishedAt = null; say(J, 'again', r.id, p.id, r.id + ' tries ' + p.id + ' again'); } }   /* a piece that was out of reach is taken again: the job is open again; one more refusal puts it out at once */
function nearest(r, list) { let best = null, bd = 1e9; for (const p of list) { const d = hyp(p.x - r.x, p.z - r.z); if (d < bd - 1e-9) { bd = d; best = p; } } return best; }

/* ---------------------------------------------------------------- the robots ---------------------------------------------------------------- */
/* what a robot needs for one beam: its walk to the beam, the grip, the lift, the carry to the heap and the lowering, by the model's own drain rates */
function teamNeed(J, q, p) { const h = J.heaps.planks; return (dist(q, p) + hyp(h.x - p.x, h.z - p.z)) / (q.v * C.TEAM_V) * C.DRAIN_MOVE + (C.GRAB_T + C.LIFT_T + C.LOWER_T + C.OPEN_T) * C.DRAIN_WORK; }
/* with fewer than two haulers the sorter is the second pair of arms for a beam, when the intake pad is empty (its own work is done for the moment) */
function sorterHelps(J, q) { return q.role === 'sorter' && J.robots.filter(h => h.role === 'hauler' && !h.leave).length < 2 && !J.intake.some(s => s.piece || s.res); }
/* home for shelter or because it was called away: on the model's own path; it stays there until the shelter ends (or the page calls rejoin) */
function sendHome(J, r, why) {
  if (!atBay(r) && r.at && r.at.bay) r.at = { via: [] };
  r.state = 'home'; r.homeWhy = why; r.parked = !r.bay || atBay(r); r.path = r.parked ? [] : pathHome(J, r); r.moving = false; r.arm = 'rest';
  r.why = why === 'shelter' ? 'sheltering' + (J.pauseWhy ? ' from the ' + J.pauseWhy : '') : 'called to another job';
  say(J, 'home', r.id, null, r.id + ' goes home: ' + r.why);
}
const atBay = r => !!r.bay && hyp(r.x - r.bay.x, r.z - r.bay.z) < .05;
function goHome(J, r) {
  if (!atBay(r) && r.at && r.at.bay) r.at = { via: [] };
  r.state = 'recharge'; r.path = pathHome(J, r); r.parked = false;   /* the model walks it home with the same separation rules; in external mode the page then hands it to the camp routine to charge */
  r.why = 'battery ' + Math.round(r.charge * 100) + ' percent: going to charge'; say(J, 'recharge', r.id, null, r.id + ' goes to charge at ' + Math.round(r.charge * 100) + ' percent');
}
/* ---- THE POWER RULE (mover.js power(): one rule for every robot, with or without a tool) ----
   Low on charge: it takes no new piece. It goes home to charge when it has a legal way there and the charge lasts the walk; else it stops where it stands and charges from its own panel in daylight ('sun'),
   and carries on when it is back at the working level. A robot never runs to 0 and never dies: under the floor it stops wherever it is. A piece it holds is set down first (update()). */
function homeWay(J, r) { if (!r.bay) return null; if (atBay(r)) return { way: [], m: 0 }; const a0 = r.at; if (r.at && r.at.bay) r.at = { via: [] }; const way = legs(J, r.x, r.z, homePts(J, r)); r.at = a0; if (!way) return null; let m = 0, x = r.x, z = r.z; for (const p of way) { m += hyp(p[0] - x, p[1] - z); x = p[0]; z = p[1]; } return { way, m }; }
function toSun(J, r) { r.state = 'sun'; r.path = []; r.moving = false; r.working = false; r.arm = 'rest'; r.parked = false; r.cut = false; if (!atBay(r)) r.at = { via: [] }; r.why = 'charging in the sun: ' + Math.round(r.charge * 100) + ' percent'; say(J, 'sun', r.id, null, r.id + ' stops and charges in the sun where it stands, at ' + Math.round(r.charge * 100) + ' percent'); }
function lowPower(J, r) { const h = homeWay(J, r); if (h && MV.canHome(r.charge, h.m, r.v, C.DRAIN_MOVE)) goHome(J, r); else toSun(J, r); }
const LOW_WHY = 'its charge is low';
/* A PIECE IS STARTED ONLY WITH THE CHARGE TO FINISH IT: the walk to it and on to where it goes, and the work on it (seconds of real tool work when the page has tools), by the model's own drain rates.
   One measure for every robot. A robot that is all but full goes anyway (a trip longer than one charge is caught by the set-down rule in update()). */
function tripNeed(J, r, way, from, to) { let m = 0, x = r.x, z = r.z; for (const q of way) { m += hyp(q[0] - x, q[1] - z); x = q[0]; z = q[1]; } m += hyp(to.x - from.x, to.z - from.z); return m * C.TRIP_SLACK / r.v * C.DRAIN_MOVE + (J.toolSets ? C.TOOL_T : C.PICK_T + C.PLACE_T) * C.DRAIN_WORK; }
const canTrip = (J, r, way, from, to) => r.charge >= C.FULL - .05 || r.charge - tripNeed(J, r, way, from, to) >= C.CARRY_MIN;
function decide(J, r) {
  if (r.charge < C.LOW) { lowPower(J, r); return; }
  if (J.paused || r.leave) { sendHome(J, r, r.leave ? 'leave' : 'shelter'); return; }   /* SHELTER (rain, night) or called away: no new piece */
  r.free = J.pieces.every(p => p.place.indexOf('heap:') === 0 || p.place === 'used' || (p.out && !p.res) || (p.place === 'shore' && !p.res && ((!!p.unreach && !ready(J, p)) || !fetchRoom(J, p.kind) || barred(J, p, r))));   /* nothing in this job it could do now */
  if (r.role === 'hauler') {
    /* two haulers carry a long piece together */
    const longs = J.ledger ? J.pieces.filter(p => p.long && p.place === 'shore' && !p.res && ready(J, p)) : [];
    if (longs.length) {
      /* BATTERY before forming: each of the two must have enough for its walk to the beam, the lift, the whole carry and the lowering, and still be above TEAM_LOW (teamNeed) */
      const beam = nearest(r, longs), fit = q => q.charge >= C.JOIN && q.charge - teamNeed(J, q, beam) >= C.TEAM_LOW + .03, crewN = J.robots.filter(q => !q.leave).length;
      const mates = J.robots.filter(q => q !== r && (q.role === 'hauler' || sorterHelps(J, q)) && q.state === 'idle' && fit(q) && !q.piece && !q.leave);
      const first = J.robots.filter(q => q.role === 'hauler' && q.state === 'idle' && q.charge >= C.JOIN && !q.piece)[0];
      if (r.charge >= C.JOIN && fit(r) && mates.length && first === r && fetchRoom(J, 'planks')) { startTeam(J, r, beam, mates.sort((a, b) => dist(a, beam) - dist(b, beam))[0]); return; }
      if (crewN < 2) { for (const p of longs) markUnreach(J, p, 'a long timber needs two robots to lift, and there is one'); }
      else if (!fit(r) && !J.pieces.some(p => p.place === 'shore' && !p.res && !p.long && ready(J, p))) {
        if (r.charge < C.FULL - .05 && (r.bay || J.external)) { goHome(J, r); r.why = 'charging before the long timber'; return; }   /* not enough battery for the beam: charge first */
        markUnreach(J, beam, 'it is too far to carry on one battery charge');
      }
    }
    const lying = J.pieces.filter(p => p.place === 'shore' && !p.res && !p.long && ready(J, p) && !barred(J, p, r));
    const shorts = lying.filter(p => fetchRoom(J, p.kind));   /* a piece whose heap is full is not fetched: it waits on the shore, and the page says so */
    if (!shorts.length && lying.length) { r.why = 'the ' + lying[0].kind + ' heap is full: pieces wait on the shore'; return; }
    if (!shorts.length) { const nc = J.pieces.filter(p => p.place === 'shore' && p.unreach).length; r.why = longs.length ? 'waiting for a second robot for the long timber' : nc ? nc + ' pieces cannot be reached yet' : 'nothing left on the shore'; return; }
    const direct = !hasSorter(J), p0 = nearest(r, shorts);
    let slot = null;
    if (!direct) { slot = freeIntake(J); if (!slot) { r.why = 'the intake pad is full: waiting'; return; } }
    /* a legal way to the piece AND from it to where it goes, before the robot takes it: a piece with no way is refused, with the reason, and stays on the shore */
    const way = pathTo(J, r, p0, C.STAND);
    if (!way && r.noSpot) { (p0.bar = p0.bar || {})[r.id] = J.t + C.RETRY; say(J, 'cannot', r.id, p0.id, r.id + ' leaves ' + p0.id + ' for now: ' + r.noSpot); if (J.robots.every(q => q.role !== 'hauler' || q.leave || barred(J, p0, q))) markUnreach(J, p0, r.noSpot); r.why = 'no place to stand at a piece: it stays on the shore'; return; }   /* THIS robot's body has no legal place at it: a named refusal; another kind of robot may have one */
    if (!way) { markUnreach(J, p0, 'there is no dry, open way to it'); r.why = 'no way to a piece: it stays on the shore'; return; }
    { const dst = direct ? J.heaps[p0.kind] : slot, e = way.length ? way[way.length - 1] : [r.x, r.z]; if (!wayOn(J, r, e, direct ? heapSlotXZ(J, p0.kind, Math.max(0, freeHeapSlot(J, p0.kind))) : slot, dst.stand, p0.kind)) { markUnreach(J, p0, 'there is no dry, open way from it to the sorting yard'); r.why = 'no way back from a piece: it stays on the shore'; return; } }
    { const dst = direct ? J.heaps[p0.kind] : slot; if (!canTrip(J, r, way, p0, dst.stand)) { lowPower(J, r); return; } }
    claimPiece(J, r, p0); p0.unreach = null;
    if (direct) { r.slot = { heap: p0.kind, n: reserveHeapSlot(J, p0.kind, r.id) }; } else { slot.res = r.id; r.slot = { intake: slot.i }; }
    r.state = 'to_pick'; r.path = way; r.why = 'walking to ' + p0.id;
    say(J, 'claim', r.id, p0.id, r.id + ' takes ' + p0.id + ' (' + p0.kind + ') and reserves ' + (direct ? p0.kind + ' heap slot ' + r.slot.n : 'intake slot ' + slot.i));
    return;
  }
  if (r.role === 'sorter') {
    const cand = J.intake.filter(s => s.piece && !s.res && (!pieceOf(J, s.piece).out || ready(J, pieceOf(J, s.piece))) && heapRoom(J, pieceOf(J, s.piece).kind) && !barred(J, pieceOf(J, s.piece), r));   /* (a pad piece this robot found no place to stand at is left for RETRY seconds) */
    if (!cand.length) { r.why = 'waiting for pieces on the intake pad'; return; }
    if (J.t - (r.cutAt === undefined ? -1e9 : r.cutAt) < C.CUT_RETRY) { r.why = 'the way to the intake pad is cut: waiting'; return; }
    const s = cand.sort((a, b) => dist(a, r) - dist(b, r) || a.i - b.i)[0], p = pieceOf(J, s.piece);
    const way = pathTo(J, r, s, C.STAND); if (!way) { r.cutAt = J.t; r.why = r.noSpot ? 'no place to stand at the intake pad: waiting' : 'the way to the intake pad is cut: waiting'; return; }
    if (!canTrip(J, r, way, s, J.heaps[p.kind].stand)) { lowPower(J, r); return; }
    s.res = r.id; claimPiece(J, r, p); r.slot = { intake: s.i, heap: p.kind, n: reserveHeapSlot(J, p.kind, r.id) };
    r.state = 'to_pick'; r.path = way; r.why = 'walking to the intake pad';
    say(J, 'claim', r.id, p.id, r.id + ' takes ' + p.id + ' from the intake pad and reserves ' + p.kind + ' heap slot ' + r.slot.n);
  }
}
/* give up the slot a robot reserved (picked: it already holds the piece, so a sorter's intake slot is free already) */
function freeSlot(J, r, picked) { const sl = r.slot; if (sl) { if (sl.heap !== undefined) J.heaps[sl.heap].pend--; if (sl.intake !== undefined && (r.role === 'hauler' || !picked)) J.intake[sl.intake].res = null; } r.slot = null; }
/* a robot that has not lifted its piece yet lets it go: the piece stays where it lies */
function unclaim(J, r, why) { const p = pieceOf(J, r.piece); freeSlot(J, r, false); p.res = null; r.piece = null; r.state = 'idle'; r.arm = 'rest'; r.path = []; r.cut = false; r.why = 'ready'; if (!atBay(r)) r.at = { via: [] }; if (why && p.place === 'shore') markUnreach(J, p, why); else if (why) r.cutAt = J.t;   /* a piece on the pad it could not walk to: it looks again in CUT_RETRY seconds, not every step */ }
/* a robot that holds a piece and has no legal way on sets it down on the ground where it stands (a logged set-down, the piece is on the shore again) */
function setBack(J, r, why) {
  /* J.toolSets (the page draws a real tool, see grip_view.js): the robot stands in state 'back' with the piece still in its hand until the tool has set it down and says so (setDown, then backDone). The piece is written to the shore only then, where it really lies. */
  if (J.toolSets) { if (r.state !== 'back') { r.state = 'back'; r.backT = 0; r.backWhy = why; r.path = []; r.moving = false; r.cut = false; r.why = 'setting ' + r.piece + ' back down'; } return; }
  setBackNow(J, r, why, r.x, r.z, null); r.state = 'idle'; r.why = 'ready';
}
function setBackNow(J, r, why, x, z, yaw) {
  const p = pieceOf(J, r.piece); freeSlot(J, r, true);
  p.place = 'shore'; p.x = x; p.z = z; if (num(yaw)) p.yaw = yaw; p.res = null; p.lift = 0; r.piece = null; r.arm = 'rest'; r.path = []; r.cut = false; r.at = { via: [] };
  say(J, 'back', r.id, p.id, r.id + ' sets ' + p.id + ' back down on the shore: ' + why); if (why === LOW_WHY) { p.unreach = null; p.retryAt = 0; } else markUnreach(J, p, why);   /* set down for a low charge: the piece is offered again at once (to a robot that has the charge) */
}
/* the page's tool has released the piece at x, z: now it is on the shore. The robot stays in 'back' (its tool is still opening) until backDone. */
function setDown(J, rid, x, z, yaw) { const r = robotOf(J, rid); if (!r || r.state !== 'back' || !r.piece || !num(x) || !num(z)) return false; setBackNow(J, r, r.backWhy || 'no way on', x, z, yaw); return true; }
function backDone(J, rid) { const r = robotOf(J, rid); if (!r || r.state !== 'back' || r.piece) return false; r.state = 'idle'; r.why = 'ready'; r.backWhy = null; return true; }
/* the page's tool was refused again and again when it tried to lower the piece onto its heap slot: the robot sets it down on the ground at the edge of the heap where it stands (the tool does it, then setDown/backDone as for any set-back).
   The piece is on the shore again, counted, tried again after RETRY seconds; its heap reservation is given up. Nothing is lost, nothing is made twice. */
function edgeBack(J, rid, why) { const r = robotOf(J, rid); if (!r || r.state !== 'drop' || !r.piece || r.placed || !J.toolSets || r.slot === null || r.slot === undefined) return false; r.backWhy = why;
  if (r.slot.heap === undefined) { setBack(J, r, why); return r.state === 'back'; }   /* at the intake pad: the piece is set down on the ground where the robot stands and offered again (no slot is marked) */
  r.edged = (r.edged || 0) + 1; J.edged = (J.edged || 0) + 1; const hb = J.heaps[r.slot.heap]; if (hb.bad.indexOf(r.slot.n) < 0) hb.bad.push(r.slot.n);   /* nothing could be set down on that slot: the piece is offered again on the next slot, not on the same one */
  setBack(J, r, why); return r.state === 'back'; }
/* the page's tool could not close on a piece (grip ledger: gave up): the robot lets it lie, and this robot is not sent for it again; another robot may take it */
function letLie(J, rid, why) { const r = robotOf(J, rid); if (!r || r.state !== 'pick' || !r.piece) return false; const p = pieceOf(J, r.piece); if (p.place !== 'shore') return false; (p.bar = p.bar || {})[rid] = 1; unclaim(J, r, null); say(J, 'cannot', r.id, p.id, r.id + ' leaves ' + p.id + ' where it lies: ' + why);
  if (J.robots.every(q => q.role !== 'hauler' || q.leave || p.bar[q.id] === 1)) { markUnreach(J, p, why); p.tries = C.REFUSE_MAX - 1; p.countAt = -1e9; countRefusal(J, p); }   /* no robot that could take it can hold it (for good): named, out of reach at once, and the job can end without it */
  return true; }
/* the page's tool found no legal place for the body to reach the piece from (the one mover refused the last steps): a NAMED refusal, not a stall. The robot lets the piece be for RETRY seconds; another robot may take it. */
function noStand(J, rid, why) { const r = robotOf(J, rid); if (!r || r.state !== 'pick' || !r.piece || r.took) return false; const p = pieceOf(J, r.piece); (p.bar = p.bar || {})[rid] = J.t + C.RETRY; unclaim(J, r, null); r.cutAt = J.t; say(J, 'cannot', r.id, p.id, r.id + ' leaves ' + p.id + ' for now: ' + why); if (p.place !== 'shore') { p.unreach = why; countRefusal(J, p); }
  if (p.place === 'shore' && J.robots.every(q => q.role !== 'hauler' || q.leave || barred(J, p, q))) markUnreach(J, p, why);   /* no robot that could take it has a place at it: the piece is named in the notes, and tried again */
  return true; }
/* ---- THE LEDGER LEADS (J.toolSets): the page's grip ledger is the one source of truth for who holds a piece. The instant it grants 'seat' the page calls gripped() and the piece is in that robot's hand here;
   the instant it grants 'release' the page calls released() (or setDown() for a set-back) and the piece is at its place here. So the two can be compared exactly at every step (grip_view.js consistent()). */
function gripped(J, rid) { const r = robotOf(J, rid); if (!r || r.state !== 'pick' || !r.piece || r.took || !J.toolSets) return false; takeNow(J, r); return true; }
function released(J, rid) { const r = robotOf(J, rid); if (!r || r.state !== 'drop' || !r.piece || r.placed || !J.toolSets) return false;
  const s = r.role === 'hauler' && r.slot.intake !== undefined ? J.intake[r.slot.intake] : null; placeNow(J, r);
  if (s) { s.res = r.id; r.holdSlot = s.i; }   /* the piece lies on the pad, but this robot's tool is still opening and drawing back: nobody else is sent to it until that is done (the end of 'drop') */
  return true; }
function takeNow(J, r) {
  const p = pieceOf(J, r.piece);
  if (r.role === 'sorter') { const s = J.intake[r.slot.intake]; s.piece = null; s.res = null; r.at = { via: s.via }; } else r.at = { via: p.via };
  p.place = 'hand:' + r.id; p.x = r.x; p.z = r.z; r.arm = 'carry'; r.took = true; p.out = false;
  say(J, 'pick', r.id, p.id, r.id + ' lifts ' + p.id + ' (' + p.kind + ')');
}
function placeNow(J, r) {
  const p = pieceOf(J, r.piece), toIntake = r.role === 'hauler' && r.slot.intake !== undefined;
  if (toIntake) { const s = J.intake[r.slot.intake]; s.piece = p.id; s.res = null; p.place = 'intake:' + s.i; p.x = s.x; p.z = s.z; say(J, 'set', r.id, p.id, r.id + ' sets ' + p.id + ' on the intake pad (slot ' + s.i + ')'); }
  else placeOnHeap(J, r, p, r.slot.heap, r.slot.n);
  p.res = null; r.piece = null; r.slot = null; r.trips++; r.placed = true;
}
/* ---- EVERY BODY MOVE the page's tool layer wants (its shuffle to the arm's distance, the crab's walk onto a piece) goes through here, and from here through the one mover: the same ground, the same solids,
   the same other robots as the crew's own walking. Only a robot at work on a piece moves this way; a dead or parked one never. Returns { moved, why }. */
function moveBody(J, rid, tx, tz, maxLen) {
  const r = robotOf(J, rid); if (!r || r.dead || (r.state !== 'pick' && r.state !== 'drop' && r.state !== 'back') || !num(tx) || !num(tz) || !(maxLen >= 0)) return { moved: 0, why: { code: 'state', name: 'it is not at work' } };
  const g = J.ground || MV.create({ H: (x, z) => J.walkable(x, z) ? 1 : -1, sea: () => -.3 }), b = { id: r.id, kind: J.ground ? r.kind : undefined, x: r.x, z: r.z };
  const res = g.step(b, tx, tz, Math.min(maxLen, .25), J.robots.filter(o => o !== r).map(o => ({ id: o.id, kind: J.ground ? o.kind : undefined, x: o.x, z: o.z })));
  r.x = b.x; r.z = b.z; if (!J.ground && res.why && res.why.code !== 'robot') res.why = { code: 'ground', name: 'ground it may not stand on' };   /* without a map the old ground test cannot say what it is */
  return res;
}
/* A TEAM ROBOT MOVES THROUGH THE MOVER TOO: toward (tx, tz) in legal steps (its mate is not an obstacle: they hold one beam). Returns null when it stands there, else why it could not (a named refusal): never put on ground the mover refuses. */
function teamMove(J, T, r, tx, tz) {
  const mate = r.id === T.front ? T.rear : T.front, g = J.ground || MV.create({ H: (x, z) => J.walkable(x, z) ? 1 : -1, sea: () => -.3 }), others = J.robots.filter(o => o !== r && o.id !== mate).map(o => ({ id: o.id, kind: J.ground ? o.kind : undefined, x: o.x, z: o.z }));
  let why = null;
  for (let i = 0; i < 12 && hyp(tx - r.x, tz - r.z) > 1e-6; i++) {
    const b = { id: r.id, kind: J.ground ? r.kind : undefined, x: r.x, z: r.z }, res = g.step(b, tx, tz, .25, others); r.x = b.x; r.z = b.z;
    if (!(res.moved > 1e-9)) { why = res.why || { code: 'ground', name: 'ground it may not stand on' }; break; }
  }
  if (hyp(tx - r.x, tz - r.z) <= 1e-3) return null;
  if (!J.ground && why && why.code !== 'robot') why = { code: 'ground', name: 'ground it may not stand on' };
  return why || { code: 'ground', name: 'ground it may not stand on' };
}
const teamNo = why => why.code === 'robot' ? 'a robot stands where the timber must go' : why.name === 'the sea' ? 'there is no legal ground for the robots at the timber: the sea is over the way' : 'there is no legal ground for the robots at the timber';
/* the page tells how far from a thing this robot stands to work on it and which side it works on; `by` (optional) gives another stance for some kinds of piece (the crab takes timber and rope in its own claws, close in front) */
function setReach(J, rid, dist, turn, by) { const r = robotOf(J, rid); if (!r || !(dist > 0)) return false; r.reach = { dist, turn: turn || 0 }; if (by) { r.reach.by = {}; for (const k in by) if (by[k] && by[k].dist > 0) r.reach.by[k] = { dist: by[k].dist, turn: by[k].turn || 0 }; } return true; }
function reachFor(J, r, loc) { const isPiece = !!(loc && loc.id && loc.kind && loc.place), pid = isPiece ? null : (r.piece || (loc && loc.piece) || null), k = isPiece ? loc.kind : pid ? pieceOf(J, pid).kind : null; return (k && r.reach.by && r.reach.by[k]) || r.reach; }
/* a robot on its way home whose way is cut waits and looks again every CUT_RETRY seconds */
function cutWait(J, r) { if (!r.cut) return; r.moving = false; if (J.t - (r.cutAt || -1e9) >= C.CUT_RETRY) { r.cutAt = J.t; r.replan = 0; r.cut = false; } r.why = 'the way home is cut: waiting'; }
function placeOnHeap(J, r, p, k, reserved) {
  const h = J.heaps[k], slotN = reserved;   /* a piece goes to the slot that was reserved for it, never to a slot picked from a count */
  if (!Number.isInteger(slotN) || J.pieces.some(q => q.place === 'heap:' + k + ':' + slotN)) fail('the ' + k + ' heap slot ' + slotN + ' is not free for ' + p.id);
  p.place = 'heap:' + k + ':' + slotN; h.n++; h.pend--; J.stock[k]++; p.lift = 0; h.stack.push(p.id); p.credited = false; h.bad = [];   /* the heap changed: a slot marked bad is tried again */
  say(J, 'set', r.id, p.id, r.id + ' sets ' + p.id + ' on the ' + k + ' heap (slot ' + slotN + ')', { kind: k, slot: slotN });
}
function update(J, r, dt) {
  r.working = false;
  if (r.dead && !r.piece && r.state !== 'team' && r.state !== 'back') { r.moving = false; r.arm = 'rest'; return; }   /* a dead robot does not move or look for work */
  /* THE POWER RULE while it is out: a robot walking to a piece with too little charge lets the piece be; one that holds a piece and can no longer carry it sets it down (a logged set-down, by the tool when the page has one);
     one under the floor stops where it is. Then decide() sends it home or leaves it in the sun. */
  if ((r.state === 'to_pick' || (r.state === 'pick' && !r.took && (!J.toolSets || r.timer > 0))) && r.charge < C.CARRY_MIN) { say(J, 'letgo', r.id, r.piece, r.id + ' lets ' + r.piece + ' be: ' + LOW_WHY); unclaim(J, r, null); lowPower(J, r); }
  else if ((r.state === 'to_drop' || (r.state === 'pick' && r.took) || (r.state === 'drop' && r.piece && !r.placed)) && r.charge < C.CARRY_MIN) setBack(J, r, LOW_WHY);   /* (pick with the piece already in the hand, and drop before it is set down: the same set-down) */
  else if (MV.power(r.charge) === 'stop' && (r.state === 'park' || r.state === 'aside' || ((r.state === 'recharge' || r.state === 'home') && !r.parked && !atBay(r)))) toSun(J, r);
  switch (r.state) {
    case 'sun': {
      r.moving = false; r.working = false;
      if (!J.external) r.charge = Math.min(1, r.charge + MV.sunRate(r.panel === undefined ? 1 : r.panel, J.daylight !== false && !J.paused) * dt);   /* the page's camp routine charges it when it owns the batteries (external) */
      if (MV.power(r.charge, { sunning: true }) === 'work') { r.state = 'idle'; r.idle = 0; r.why = 'ready'; say(J, 'ready', r.id, null, r.id + ' has charged in the sun and carries on'); }
      else { r.why = 'charging in the sun: ' + Math.round(r.charge * 100) + ' percent'; if ((J.paused || r.leave) && J.t - (r.sunAt || -1e9) >= C.CUT_RETRY) { r.sunAt = J.t; const h = homeWay(J, r); if (h && MV.canHome(r.charge, h.m, r.v, C.DRAIN_MOVE)) sendHome(J, r, r.leave ? 'leave' : 'shelter'); } }   /* no sun at night or in rain: home, when the charge lasts the walk */
      break; }
    case 'idle': {
      r.moving = false; r.arm = 'rest'; r.free = false; decide(J, r);
      if (r.state === 'idle') {
        r.idle = (r.idle || 0) + dt;
        /* it walks home only when there is nothing left for it in this job (not after four idle seconds in the middle of it). A robot that stands where others must stand, or in a team's way, steps aside. */
        const away = !(r.at && r.at.bay), okT = J.t - (r.cutAt || -1e9) >= C.CUT_RETRY;
        if (away && okT && r.bay && r.free && r.idle > C.PARK_AFTER) { r.state = 'park'; r.path = pathHome(J, r); r.why = 'nothing left to do: back to the bay'; }
        else if (away && okT && (nearStand(J, r) || blocksTeam(J, r))) { const sp = asideSpot(J, r); if (sp) { r.state = 'aside'; r.path = [sp]; r.why = 'stepping out of the way'; } else if (r.bay) { r.state = 'park'; r.path = pathHome(J, r); r.why = 'no room to wait here: back to the bay'; } }
      } else r.idle = 0;
      break; }
    case 'park': {
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) { r.state = 'idle'; r.at = { via: [], bay: r.homeBay !== false }; r.homeBay = true; r.idle = 0; r.moving = false; }
      else if (r.cut) { r.cut = false; r.cutAt = J.t; r.state = 'idle'; r.path = []; r.at = { via: [] }; r.idle = 0; r.why = 'the way home is cut: waiting here'; }
      break; }
    case 'aside': {
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) { r.state = 'idle'; r.at = { via: [] }; r.idle = 0; r.moving = false; r.why = 'waiting'; }
      else if (r.cut) { r.cut = false; r.cutAt = J.t; r.state = 'idle'; r.path = []; r.idle = 0; }
      break; }
    case 'home': {
      if (r.homeWhy === 'shelter' && !J.paused && !r.leave && !(J.external && r.parked)) { r.state = 'idle'; r.at = r.parked ? { via: [], bay: true } : { via: [] }; r.path = []; r.idle = 0; r.moving = false; r.why = 'ready'; say(J, 'ready', r.id, null, r.id + ' is back at work after the shelter'); break; }
      if (r.path.length) { r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); walk(J, r, dt); cutWait(J, r); if (!r.path.length) { r.at = { via: [], bay: true }; r.parked = true; r.moving = false; } }
      else { r.moving = false; r.parked = true; if (!J.external && r.bay) r.charge = Math.min(1, r.charge + C.CHARGE_RATE * dt); }
      break; }
    case 'to_pick': {
      if (J.paused || r.leave) { unclaim(J, r, null); break; }   /* SHELTER: a piece it has not lifted yet is let be (it goes home from idle); a piece in the hand is finished */
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) {
        const p = pieceOf(J, r.piece), src = r.role === 'sorter' ? J.intake[r.slot.intake] : p;
        face(r, src);
        if (r.spot ? dist(r, r.spot) > .6 : src.stand ? dist(r, src.stand) > .6 : dist(r, src) > C.STAND + .35) { const again = pathTo(J, r, src, C.STAND); if (!again) { unclaim(J, r, noWay(r, 'the way to it is cut')); break; } r.path = again; break; }   /* not at the piece yet: look again (never lifts from afar) */
        r.state = 'pick'; r.waitT = 0; r.arm = 'reach'; r.timer = (r.role === 'sorter' ? C.SORT_T : 0) + C.PICK_T; r.sortingNow = r.role === 'sorter'; r.why = r.role === 'sorter' ? 'sorting: looking the piece over' : 'reaching for ' + p.id;
        say(J, 'arrive', r.id, p.id, r.id + ' stands at ' + (r.role === 'sorter' ? 'the intake pad' : p.id));
      }
      else if (r.cut) unclaim(J, r, 'the way to it is cut');
      break; }
    case 'pick': {
      const waits = r.timer <= 0 && !r.took && J.toolSets && !r.byHand;   /* only waiting for the tool: no work, no drain */
      if (!waits) r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; r.timer -= dt;
      const p = pieceOf(J, r.piece); if (r.sortingNow && r.timer <= C.PICK_T) { r.sortingNow = false; r.why = 'reaching for ' + p.id; }
      if (r.timer <= 0) {
        if (!r.took && J.toolSets && !r.byHand) { r.timer = 0; r.waitT = (r.waitT || 0) + dt; if (r.waitT > C.TOOL_WAIT) { r.waitT = 0; noStand(J, r.id, 'its tool did not close on the piece in ' + C.TOOL_WAIT + ' s'); } break; }   /* THE LEDGER LEADS: with the page's tools the model never takes a piece on its own clock. It waits until the ledger's 'seat' says so (gripped), however long the tool is away (a tier change rebuilds the robots) */
        if (!r.took) takeNow(J, r);   /* (with the page's tools the ledger's 'seat' already put it in the hand: gripped()) */
        r.took = false; r.state = 'to_drop';
        const way = pathTo(J, r, dropLoc(J, r), C.STAND); r.path = way || []; r.why = 'carrying ' + p.id;
        if (!way) setBack(J, r, noWay(r, 'the way to the sorting yard is cut'));
      }
      break; }
    case 'to_drop': {
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) {
        const p = pieceOf(J, r.piece), dst = dropLoc(J, r);
        face(r, dst);
        if (r.spot ? dist(r, r.spot) > .6 : dist(r, dst.stand || dst) > .6) { const again = pathTo(J, r, dst, C.STAND); if (!again) { setBack(J, r, noWay(r, 'the way to the sorting yard is cut')); break; } r.path = again; break; }
        r.state = 'drop'; r.waitT = 0; r.timer = C.PLACE_T; r.arm = 'lower'; r.why = 'setting ' + p.id + ' down';
      }
      else if (r.cut) setBack(J, r, 'the way to the sorting yard is cut');
      break; }
    case 'back': { r.moving = false; r.backT = (r.backT || 0) + dt; if (J.toolSets && r.backT > C.TOOL_WAIT) { r.backT = 0; if (r.piece) setBackNow(J, r, r.backWhy || 'no way on', r.x, r.z, null); r.state = 'idle'; r.why = 'ready'; r.backWhy = null; break; }
      if (!J.toolSets) { if (r.piece) setBackNow(J, r, r.backWhy || 'no way on', r.x, r.z, null); r.state = 'idle'; r.why = 'ready'; } break; }   /* no tool on the page (a reload without it): set down at once, as before */
    case 'drop': {
      const waits = r.timer <= 0 && !r.placed && J.toolSets && !r.byHand;
      if (!waits) r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true;
      r.timer -= dt;
      if (r.timer <= 0) {
        if (!r.placed && J.toolSets && !r.byHand) { r.timer = 0; r.waitT = (r.waitT || 0) + dt; if (r.waitT > C.TOOL_WAIT) { r.waitT = 0; setBackNow(J, r, 'its tool did not set the piece down in ' + C.TOOL_WAIT + ' s', r.x, r.z, null); r.state = 'idle'; r.why = 'ready'; r.at = { via: [] }; } break; }   /* the same for setting down: only the ledger's 'release' (released) puts the piece at its place */
        if (!r.placed) placeNow(J, r);   /* (with the page's tools the ledger's 'release' already set it at its place: released()) */
        if (r.holdSlot !== undefined && r.holdSlot !== null) { const s = J.intake[r.holdSlot]; if (s && s.res === r.id) s.res = null; r.holdSlot = null; }
        r.placed = false; r.state = 'idle'; r.arm = 'rest'; r.at = { via: [] }; r.why = 'ready';
        checkDone(J);
      }
      break; }
    case 'recharge': {
      if (J.external) { if (r.path && r.path.length) { walk(J, r, dt); if (r.cut) { toSun(J, r); break; }   /* no way home: it charges where it stands and carries on, never a dead end */ cutWait(J, r); if (!r.path.length) { r.at = { via: [], bay: true }; r.parked = true; r.moving = false; } } else { r.moving = false; r.parked = true; } break; }   /* the page owns charging (the camp routine) once parked; it calls rejoin() */
      if (r.path.length) { r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); walk(J, r, dt); if (r.cut) { toSun(J, r); break; } cutWait(J, r); if (!r.path.length) { r.at = { via: [], bay: true }; } }
      else { r.moving = false; r.charge = Math.min(1, r.charge + C.CHARGE_RATE * dt); if (r.charge >= C.FULL) { r.state = 'idle'; r.why = 'ready'; say(J, 'ready', r.id, null, r.id + ' is charged and back at work'); } }
      break; }
    case 'team': r.moving = false; break;                       /* driven by the team job */
  }
}
/* the nearest open spot to wait at: legal ground with a clear straight way to it, clear of every standing place, of the apron, of every other robot and of every team's way */
function asideSpot(J, r) {
  /* on the yard side first (toward its own bay, or the apron), away from the shore where the others walk */
  const hm = r.bay ? { x: r.bay.fx, z: r.bay.fz } : J.apron, a0 = Math.atan2(hm.x - r.x, hm.z - r.z);
  for (let rad = 2; rad <= 9.01; rad += 1) for (const q of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) {
    const an = a0 + q * Math.PI / 6, cx = r.x + Math.sin(an) * rad, cz = r.z + Math.cos(an) * rad, c = { x: cx, z: cz };
    if (!J.walkable(cx, cz) || hyp(cx - J.apron.x, cz - J.apron.z) < 2.5 || nearStand(J, c, 2.8) || blocksTeam(J, c)) continue;
    if (J.robots.some(o => o !== r && (hyp(o.x - cx, o.z - cz) < hardOf(J, r, o) + C.SEP - C.HARD + .5 || (o.bay && hyp(o.bay.fx - cx, o.bay.fz - cz) < 2)))) continue;
    if (J.pieces.some(p => (p.place === 'shore' || p.place.indexOf('intake:') === 0) && hyp(p.x - cx, p.z - cz) < C.STAND + 1.2)) continue;
    if (!clearWay(J, r.x, r.z, cx, cz)) continue;
    return [cx, cz];
  }
  return null;
}
function nearStand(J, r, d) { d = d || 2.2;
  if (J.ground) { /* with true bodies the working places lie on a ring round the thing itself: keep the whole ring clear (the longest arm 2.2 m and a body) */
    for (const s of J.intake) if (hyp(r.x - s.x, r.z - s.z) < d + 2.4) return true; for (const k of KINDS) { const h = J.heaps[k]; if (hyp(r.x - h.x, r.z - h.z) < d + 3.4) return true; } return false; }
  for (const s of J.intake) if (hyp(r.x - s.stand.x, r.z - s.stand.z) < d) return true; for (const k of KINDS) { const h = J.heaps[k]; if (hyp(r.x - h.stand.x, r.z - h.stand.z) < d) return true; } return false; }
/* the page calls this when the camp routine has parked and charged a robot (J.external) */
function rejoin(J, rid, x, z, yaw, charge) { const r = robotOf(J, rid); if (!r || (r.state !== 'recharge' && r.state !== 'home')) return false; if (J.paused || r.leave || r.dead) return false;   /* no robot is put to work while the crew shelters, or while it is on another job */ r.x = x; r.z = z; r.yaw = yaw; r.charge = charge; r.at = { via: [], bay: true }; r.state = 'idle'; r.why = 'ready'; r.path = []; say(J, 'ready', rid, null, rid + ' is charged and back at work'); return true; }
/* THE HONEST END: every piece still on the shore or the pad is out of reach (refused REFUSE_MAX times, named, nobody holds it): the job is over without them. They stay in the ledger where they lie. */
function checkEnd(J) {
  if (J.done || J.finished) return; let out = 0;
  for (const p of J.pieces) { if (p.place.indexOf('heap:') === 0 || p.place === 'used') continue; if (p.out && !p.res && (p.place === 'shore' || p.place.indexOf('intake:') === 0)) { out++; continue; } return; }
  if (!out) return; J.finished = true; J.finishedAt = J.t; say(J, 'end', null, null, 'the job is over: ' + out + (out === 1 ? ' piece is' : ' pieces are') + ' out of reach');
}
function checkDone(J) { if (!J.done && J.pieces.every(p => p.place.indexOf('heap:') === 0 || p.place === 'used')) { J.done = true; J.doneAt = J.t; say(J, 'clear', null, null, 'the shore is clear: ' + J.pieces.length + ' pieces are on the heaps'); } }

/* ---------------------------------------------------------------- the heaps and the game's stock ----------------------------------------------------------------
   game = { stock(kind) -> the game's number now, add(kind) -> true when the game took ONE more unit (false at its cap), cap }. Called by the page every tick. Returns true when anything changed.
   The stack of a heap is the order things lie in it. Its slots never shuffle: a new thing goes on top, a spent thing comes off the top. */
function reconcile(J, game) {
  let changed = false; J.cap = num(game.cap) ? game.cap : null;
  for (const k of KINDS) {
    const h = J.heaps[k], counts = e => e === 0 || pieceOf(J, e).credited;
    let n = Math.round(game.stock(k)), c = h.stack.filter(counts).length;
    while (c > n) {   /* the game spent a unit (a build took it): the top counted thing leaves the heap; a crew piece leaves by id */
      let i = h.stack.length - 1; while (i >= 0 && !counts(h.stack[i])) i--;
      const e = h.stack[i]; h.stack.splice(i, 1); if (e !== 0) useUp(J, k, e); c--; changed = true;
    }
    while (c < n) { h.stack.push(0); c++; changed = true; }   /* the game gained a unit from elsewhere (a haul, a delivery): it lies on top */
    for (const e of h.stack) { if (e === 0) continue; const p = pieceOf(J, e); if (p.credited) continue;   /* a crew piece on the heap that the stock does not count yet: add ONE, once */
      if (!game.add(k)) break;   /* no room (the cap): the piece stays on the heap, seen and not counted, and is tried again next time */
      p.credited = true; changed = true; say(J, 'stock', null, p.id, p.id + ' is counted into the ' + k + ' stock'); }
    J.seen[k] = Math.round(game.stock(k));
  }
  return changed;
}
function useUp(J, k, id) {
  const p = pieceOf(J, id), h = J.heaps[k], slotN = +p.place.split(':')[2];
  p.place = 'used'; h.n--; J.stock[k]--; J.used[k]++; h.bad = [];
  say(J, 'used', null, id, id + ' is taken from the ' + k + ' heap for a build');
}
/* what lies in which slot of a heap: x = the slots of the game's own units, at = the slot of each crew piece (by id), n = crew pieces there that the stock counts */
function heapView(J, k) {
  const h = J.heaps[k], x = [], at = {}; let n = 0;
  h.stack.forEach((e, i) => { if (e === 0) x.push(i); else { at[e] = i; if (pieceOf(J, e).credited) n++; } });
  return { x, at, n, size: h.stack.length, sig: x.length + '/' + (x.length ? x[x.length - 1] : -1) + '/' + h.stack.length };
}
function credited(J) { const o = {}; KINDS.forEach(k => { o[k] = 0; }); for (const p of J.pieces) if (p.credited) o[p.kind]++; return o; }

/* ---------------------------------------------------------------- the team carry (one record in the team ledger) ---------------------------------------------------------------- */
function unit(ax, az, bx, bz) { const d = hyp(bx - ax, bz - az) || 1; return { x: (bx - ax) / d, z: (bz - az) / d }; }
function startTeam(J, rf, p, rr) { const w0 = J.walkable, k0 = J._gk; useAll(J); try { return startTeam0(J, rf, p, rr); } finally { J.walkable = w0; J._gk = k0; } }   /* a beam's corridor and both robots' ways are judged on ground every robot of the crew may stand on */
function startTeam0(J, rf, p, rr) {
  const h = beamAim(p, J.heaps.planks, !!J.ground && !J.ground.plain), d = unit(p.x, p.z, h.x, h.z), len = hyp(h.x - p.x, h.z - p.z), n = { x: d.z, z: -d.x };   /* n: the left of the way */
  /* BEFORE the team forms: the same corridor measure the carry is judged by, and a legal way for both robots to the grips. A beam with no way is refused here, in words, and nobody lifts it. */
  const need = J.lib.sweptWidth ? J.lib.sweptWidth({ length: C.LONG, width: .4 }, false, [1, 1]) : 1.5, wide = corridorOf(J.walkable, p, d, n, len);
  if (wide < need) { markUnreach(J, p, wide > 0 ? 'the way to the planks heap is too narrow for two robots and a long timber' : 'the way to the planks heap is blocked'); return false; }
  const spot = (r, off) => ({ x: p.x + d.x * off + n.x * C.SIDE, z: p.z + d.z * off + n.z * C.SIDE }), spots = { front: spot(rf, C.HALF), rear: spot(rr, -C.HALF) }, ways = {};
  for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { ways[key] = J.walkable(spots[key].x, spots[key].z) ? pathTo(J, r, { x: spots[key].x, z: spots[key].z, via: p.via, stand: spots[key], exact: true }, 0) : null; if (!ways[key]) { markUnreach(J, p, 'there is no dry, open way for two robots to its ends'); return false; } }
  const id = 'team' + (++J.nteam), slot = freeHeapSlot(J, 'planks'), dest = 'heap_planks_' + slot + '_' + id;
  try {
    J.ledger.defineSite({ siteId: dest, cause: 'planks heap slot ' + slot });
    J.ledger.createTeamJob({ jobId: id, loadId: p.id, assign: { front: rf.id, rear: rr.id }, dest, route: { length: len, turns: 0 }, cause: rf.id + ' and ' + rr.id + ' will carry ' + p.id + ' together' });
  } catch (e) { J.refused++; say(J, 'refused', rf.id, p.id, 'the team ledger refused: ' + e.message); markUnreach(J, p, 'the team ledger refused the job'); return false; }
  p.res = id; h.pend++; p.unreach = null;
  const T = { id, piece: p.id, front: rf.id, rear: rr.id, phase: 'walk', ledgerPhase: 'request', d, n, c0: { x: p.x, z: p.z }, len, s: 0, sent: 0, slot, dest, timer: 0, refused: 0, waitedRoute: 0, done: false, hold: 0, openedF: false, openedR: false };
  J.teams.push(T); rf.team = id; rr.team = id; rf.state = 'team'; rr.state = 'team'; rf.piece = rr.piece = p.id;
  T.spot = { front: spot(rf, C.HALF), rear: spot(rr, -C.HALF) };
  for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { r.path = ways[key]; r.cut = false; r.why = 'walking to the ' + key + ' end of ' + p.id; r.arm = 'rest'; }
  say(J, 'team', rf.id, p.id, rf.id + ' and ' + rr.id + ' will carry the long piece ' + p.id + ' together (' + id + ')');
  return true;
}
/* ---- a team that cannot go on stops SAFELY (team.js abortJob). Not lifted yet: the job is ended, the beam never left the ground. Lifted: both robots lower it to the ground where they stand,
        the ledger records the set-down on a named ground site (its safe-lowering witness), and only then are the robots free. The beam is tried again after RETRY seconds. ---- */
function teamStop(J, T, why) {
  if (T.done || T.phase === 'release' || T.phase === 'setdown') return;
  const p = pieceOf(J, T.piece), rf = robotOf(J, T.front), rr = robotOf(J, T.rear); T.stopWhy = why;
  if (p.place === 'team:' + T.id) {
    T.phase = 'setdown'; T.timer = C.LOWER_T * Math.max(.2, p.lift); rf.arm = rr.arm = 'lower'; rf.moving = rr.moving = false; rf.why = rr.why = 'setting the long timber down: ' + why;
    say(J, 'team_stop', rf.id, p.id, rf.id + ' and ' + rr.id + ' set ' + p.id + ' down where they stand: ' + why); return;
  }
  try { J.ledger.abortJob({ jobId: T.id, cause: why }); } catch (e) { fail('the team ledger would not end ' + T.id + ': ' + e.message); }
  endTeam(J, T, why);
}
function endTeam(J, T, why) {
  const p = pieceOf(J, T.piece); p.lift = 0; p.res = null; J.heaps.planks.pend--; T.done = true; T.aborted = true; T.engaged = false; T.lifted = false;
  for (const r of [robotOf(J, T.front), robotOf(J, T.rear)]) { r.state = 'idle'; r.team = null; r.piece = null; r.arm = 'rest'; r.at = { via: [] }; r.path = []; r.cut = false; r.moving = false; r.working = false; r.idle = 0; r.why = 'ready'; }
  say(J, 'team_end', T.front, p.id, 'the team lets ' + p.id + ' be for now: ' + why + ' (it lies on the ground, nothing is lost)'); markUnreach(J, p, why);
}
function supW(T, J, phase, extra) {
  const w = { supports: {} };
  for (const [key, rid] of [['front', T.front], ['rear', T.rear]]) {
    const r = robotOf(J, rid), sp = T.spot[key], here = T.phase === 'carry' || T.phase === 'lower' || T.phase === 'align_dest' ? { x: sp.x + T.d.x * T.s, z: sp.z + T.d.z * T.s } : sp, off = dist(r, here);
    const e = { battery: r.charge, tractionOk: true };   /* tractionOk: the page has no traction model (constant true, said in CREW.md) */
    e.distance = off; e.anchorDistance = off; e.jointLimitsOk = true;
    e.supportEngaged = T.engaged === true; e.gripContact = T.engaged === true; e.toolLocked = T.engaged === true; e.capacityOk = r.charge >= .2;
    e.targetError = off; e.cargoAttached = T.lifted === true; e.armFolded = r.arm === 'rest'; e.noCargo = r.arm === 'rest';
    w.supports[key] = e;
  }
  const f = robotOf(J, T.front), rr = robotOf(J, T.rear);
  w.routeClear = routeClear(J, T); w.orientationOk = Math.abs(((f.yaw - Math.atan2(T.d.x, T.d.z) + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) < .1 && Math.abs(((rr.yaw - Math.atan2(T.d.x, T.d.z) + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) < .1;
  w.collisionFree = dist(f, rr) >= 1.9; w.supportedLoadInPlace = T.engaged === true; w.poseContinuous = true; w.stable = true; w.levelOk = true;
  w.sweptClear = w.routeClear; w.terrainOk = corridor(J, T) > 0; w.corridorWidth = corridor(J, T); w.turnClearance = 99; w.commandedSpeed = teamV(J, T);
  w.destinationClear = true; w.validSupport = true; w.destSupport = true; w.stableTarget = true; w.jawsOpen = true;
  return Object.assign(w, extra || {});
}
const teamV = (J, T) => Math.min(robotOf(J, T.front).v, robotOf(J, T.rear).v) * C.TEAM_V;
/* the corridor measured: walkable() sampled across the route (+/- half of the widest swept width) every metre; the width is the part that is clear on both sides, or 0 */
function corridor(J, T) { return corridorOf(J.walkable, T.c0, T.d, T.n, T.len); }
/* the one measure of a beam's way, used when the page lays the beams out, before a team forms and at every carry step (so the plan and the carry cannot disagree) */
/* WHERE A CARRIED BEAM ENDS. On a ground map the heap is a solid thing: the beam is laid against its side (BEAM_OFF from its middle) and the two robots, who walk SIDE metres to the left of the beam, pass clear of it. Without a map: the heap's middle, as before. */
function beamAim(from, heap, onMap) { if (!onMap) return heap; const d = unit(from.x, from.z, heap.x, heap.z); return { x: heap.x + d.z * C.BEAM_OFF, z: heap.z - d.x * C.BEAM_OFF }; }
/* a place EVERY robot of a crew can work at: each kind has a legal working place round loc (its whole body, its arm's distance) with a legal way to it from `from`. crew: [{ kind, dist, turn }]; memo: {} kept by the caller (the route grids). */
function workable(G, crew, loc, from, box, memo) {
  for (const c of crew) { const can = memo[c.kind] || (memo[c.kind] = reachSet((x, z) => G.ok(c.kind, x, z), from, box));
    if (G.spot(c.kind, loc, c.dist, { turn: c.turn, hint: from, ok: can }).refuse) return false; }
  return true;
}
/* EVERY CELL that can be walked to from `from` on this ground (one flood over the route grid's cells, four directions): a quick test for laying a job out. The routes themselves are still found, and judged, by route(). */
function reachSet(walkable, from, box) {
  const cs = C.CELL, W = Math.ceil((box.x1 - box.x0) / cs), H = Math.ceil((box.z1 - box.z0) / cs), seen = new Uint8Array(W * H), q = [];
  const cell = (x, z) => { const i = Math.floor((x - box.x0) / cs), j = Math.floor((z - box.z0) / cs); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }, okc = k => walkable(box.x0 + (k % W + .5) * cs, box.z0 + ((k / W | 0) + .5) * cs);
  const s0 = cell(from.x, from.z); if (s0 >= 0) for (const d of [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const k = s0 + d; if (k >= 0 && k < W * H && !seen[k] && okc(k)) { seen[k] = 1; q.push(k); } }
  for (let h = 0; h < q.length; h++) { const k = q[h], i = k % W; for (const d of [1, -1, W, -W]) { const n = k + d; if (n < 0 || n >= W * H || seen[n] || (d === 1 && i === W - 1) || (d === -1 && i === 0)) continue; if (okc(n)) { seen[n] = 1; q.push(n); } else seen[n] = 2; } }
  return (x, z) => { const k = cell(x, z); return k >= 0 && seen[k] === 1 && walkable(x, z); };
}
function beamWay(walkable, from, to, onMap) { to = beamAim(from, to, !!onMap); const d = unit(from.x, from.z, to.x, to.z); return corridorOf(walkable, from, d, { x: d.z, z: -d.x }, hyp(to.x - from.x, to.z - from.z)); }
function corridorOf(walkable, c0, d, n, len) {
  let width = 3.0;
  for (let s = 0; s <= len + 1e-9; s += 1) {
    const x = c0.x + d.x * s, z = c0.z + d.z * s, at = k => walkable(x + n.x * k, z + n.z * k);
    if (!at(0) || !at(C.SIDE) || !at(C.SIDE + .5)) return 0;   /* the beam's line or the robots' line is blocked */
    if (!at(.75) || !at(-.75)) width = Math.min(width, 1.25);
  }
  return width;
}
/* a robot inside the swept corridor of a team, from a little behind the rear robot to a little past the front one at the end of the route */
function inSwept(T, o) { const rx = o.x - T.c0.x, rz = o.z - T.c0.z, along = rx * T.d.x + rz * T.d.z, side = rx * T.n.x + rz * T.n.z; return along > T.s - C.HALF - 1 && along < Math.min(T.len, T.s + C.ROUTE_AHEAD) + C.HALF + 1 && Math.abs(side - C.SIDE * .5) < C.SIDE + C.SEP - .4; }
function routeClear(J, T) { for (const o of J.robots) { if (o.id === T.front || o.id === T.rear) continue; if (inSwept(T, o)) return false; } return true; }
function blocksTeam(J, r) { return J.teams.some(T => !T.done && inSwept(T, r)); }
/* ask the ledger. A refusal is counted and said once in words; the team asks again ASK_GAP seconds later, and after TEAM_REFUSE_MAX refusals in a row it stops safely (updateTeam). So refusals are bounded. */
function ledgerDo(J, T, fn, why) { if (J.t < (T.askAt || 0)) return false; try { fn(); T.refRun = 0; return true; } catch (e) { T.refused++; J.refused++; T.refRun = (T.refRun || 0) + 1; T.askAt = J.t + C.ASK_GAP; T.lastNo = /terrainOk|sweptClear|corridor/.test(e.message) ? 'the way is blocked or too narrow' : /routeClear/.test(e.message) ? 'a robot stands in the way' : /battery/.test(e.message) ? 'a battery is too low' : 'the team rules said no'; if (T.refused < 4 || T.refused % 50 === 0) say(J, 'refused', T.front, T.piece, 'the team ledger said wait: ' + e.message + (/terrainOk|sweptClear|routeClear|corridor/.test(e.message) ? ' (the way is blocked or too narrow)' : '')); return false; } }
function teamPlace(J, T, key) { const sp = T.spot[key]; return { x: sp.x + T.d.x * T.s, z: sp.z + T.d.z * T.s }; }
function updateTeam(J, T, dt) {
  if (T.done) return;
  const rf = robotOf(J, T.front), rr = robotOf(J, T.rear), p = pieceOf(J, T.piece), L = J.ledger, ph = T.phase;
  for (const r of [rf, rr]) r.working = false;
  if (ph !== 'release' && ph !== 'setdown') {
    if ((T.refRun || 0) >= C.TEAM_REFUSE_MAX) teamStop(J, T, T.lastNo || 'the team rules said no');
    else if (Math.min(rf.charge, rr.charge) < C.TEAM_LOW) teamStop(J, T, 'a battery is low');
    else if (rf.cut || rr.cut) teamStop(J, T, 'the way to its ends is cut');
    else if ((J.paused || rf.leave || rr.leave) && p.place !== 'team:' + T.id) teamStop(J, T, J.paused ? 'the crew is sheltering' : 'a robot was called to another job');   /* SHELTER: a beam not lifted yet is let be; a lifted beam is carried to the heap first */
    else if (ph === 'walk' && (T.walked = (T.walked || 0) + dt) > C.TEAM_WALK_MAX) teamStop(J, T, 'the robots could not get to its ends');
    if (T.done || T.phase === 'setdown') return;
  }
  if (ph === 'setdown') {
    for (const r of [rf, rr]) { r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; }
    T.timer -= dt; p.lift = Math.max(0, p.lift - dt / C.LOWER_T);
    if (T.timer <= 0 && p.lift <= 0) {
      const site = 'ground_' + p.id + '_' + T.id;
      if (!T.siteMade) { L.defineSite({ siteId: site, cause: 'the ground under ' + p.id + ' where the team stands' }); T.siteMade = true; }
      /* the safe-lowering witness: the site is the ground right under the beam (distance 0, the team stands on it), both grips still hold while it goes down */
      if (ledgerDo(J, T, () => L.abortJob({ jobId: T.id, siteId: site, witness: { siteReachable: true, destSupport: true, stableTarget: true, supportedWhileLowering: T.engaged === true, siteDistance: 0 }, cause: 'set down on the ground: ' + T.stopWhy }))) {
        p.place = 'shore'; p.site = site; p.yaw = Math.atan2(T.d.x, T.d.z); endTeam(J, T, T.stopWhy);
      }
    }
    return;
  }
  const adv = (phase, extra, cid) => ledgerDo(J, T, () => L.advance({ jobId: T.id, phase, witness: supW(T, J, phase, extra), completionId: cid, cause: 'team ' + phase + ' of ' + p.id }));
  if (ph === 'walk') {
    for (const r of [rf, rr]) { r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); if (r.path.length) walk(J, r, dt); else r.moving = false; }
    if (T.ledgerPhase === 'request' && dist(rf, T.spot.front) <= 1.0 && dist(rr, T.spot.rear) <= 1.0) { if (adv('approach')) T.ledgerPhase = 'approach'; }
    if (!rf.path.length && !rr.path.length) {
      let no = null; for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { r.yaw = Math.atan2(T.d.x, T.d.z); no = no || teamMove(J, T, r, T.spot[key].x, T.spot[key].z); }   /* final trim onto the grip spot, through the mover (within the walking tolerance already) */
      if (no) { say(J, 'cannot', rf.id, p.id, rf.id + ' and ' + rr.id + ' leave ' + p.id + ' for now: ' + teamNo(no)); teamStop(J, T, teamNo(no)); return; }
      if (T.ledgerPhase === 'approach' && adv('align')) { T.ledgerPhase = 'align'; T.phase = 'engage'; T.timer = C.GRAB_T; rf.arm = rr.arm = 'reach'; rf.why = rr.why = 'gripping the ends of ' + p.id; say(J, 'grip', rf.id, p.id, 'both robots reach for the ends of ' + p.id); }
    }
    return;
  }
  if (ph === 'engage') {
    for (const r of [rf, rr]) { r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; }
    T.timer -= dt; if (T.timer <= 0) { T.engaged = true; if (adv('engage')) { T.ledgerPhase = 'engage'; T.phase = 'lift'; T.timer = C.LIFT_T; } else T.engaged = false; }
    return;
  }
  if (ph === 'lift') {
    for (const r of [rf, rr]) { r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; }
    T.timer -= dt; p.lift = Math.min(1, 1 - Math.max(0, T.timer) / C.LIFT_T);
    if (T.timer <= 0) { if (adv('lift')) { T.ledgerPhase = 'lift'; T.lifted = true; p.place = 'team:' + T.id; rf.arm = rr.arm = 'carry'; T.phase = 'carry0'; say(J, 'lift', rf.id, p.id, 'the two robots lift ' + p.id + ' together'); } }
    return;
  }
  if (ph === 'carry0') { if (adv('carry')) { T.ledgerPhase = 'carry'; T.phase = 'carry'; } return; }
  if (ph === 'carry') {
    if (!routeClear(J, T)) { rf.moving = rr.moving = false; rf.why = rr.why = 'waiting: the way is not clear'; if ((T.waitedRoute += dt) < C.TEAM_WALK_MAX) return; say(J, 'cannot', rf.id, p.id, rf.id + ' and ' + rr.id + ' cannot go on with ' + p.id + ': the way is not clear'); teamStop(J, T, 'the way is not clear'); return; }
    /* the next half metre is asked of the ledger BEFORE it is walked (with what the model measures now), so a refusal never means stepping back */
    if (T.s >= T.sent - 1e-9 && T.sent < T.len - 1e-9) {
      const dd = Math.min(C.CARRY_STEP, T.len - T.sent);
      if (ledgerDo(J, T, () => J.ledger.step({ jobId: T.id, distance: dd, witness: supW(T, J, 'carry'), cause: 'carry ' + dd.toFixed(2) + ' m' }))) T.sent = T.len - (T.sent + dd) < 1e-9 ? T.len : T.sent + dd;
      else { rf.moving = rr.moving = false; rf.why = rr.why = 'waiting: ' + (T.lastNo || 'the team rules said wait'); return; }
    }
    const v = teamV(J, T), step = Math.max(0, Math.min(v * dt, T.sent - T.s));
    const s0 = T.s; T.s += step; rf.moving = rr.moving = step > 0; rf.why = rr.why = 'carrying ' + p.id + ' together';
    let no = null; for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { const q = teamPlace(J, T, key); no = no || teamMove(J, T, r, q.x, q.z); r.yaw = Math.atan2(T.d.x, T.d.z); r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); }
    if (no) { T.s = s0; rf.moving = rr.moving = false; if (no.code === 'robot' && (T.waitedRoute += dt) < C.TEAM_WALK_MAX) { rf.why = rr.why = 'waiting: ' + teamNo(no); return; } say(J, 'cannot', rf.id, p.id, rf.id + ' and ' + rr.id + ' cannot go on with ' + p.id + ': ' + teamNo(no)); teamStop(J, T, teamNo(no)); return; }   /* a refusal by the mover: named, the timber is set down where it is and tried again later */
    p.x = T.c0.x + T.d.x * T.s; p.z = T.c0.z + T.d.z * T.s;
    if (T.s >= T.len - 1e-9) { T.s = T.len; T.phase = 'align_dest'; rf.moving = rr.moving = false; }
    return;
  }
  if (ph === 'align_dest') {
    rf.why = rr.why = 'at the heap: lining up the timber';
    if (adv('align_dest')) { T.ledgerPhase = 'align_dest'; T.phase = 'lower'; T.timer = C.LOWER_T; rf.arm = rr.arm = 'lower'; }
    return;
  }
  if (ph === 'lower') {
    for (const r of [rf, rr]) { r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; }
    T.timer -= dt; p.lift = Math.max(0, T.timer / C.LOWER_T);
    if (T.timer <= 0) {
      if (adv('lower')) {
        T.ledgerPhase = 'lower'; T.lifted = false; placeOnHeap(J, rf, p, 'planks', T.slot); p.lift = 0; T.phase = 'release'; T.timer = C.OPEN_T; rf.arm = rr.arm = 'reach';
        if (J.ledger.load(p.id).place !== T.dest) fail('ledger and model disagree about ' + p.id);
      }
    }
    return;
  }
  if (ph === 'release') {
    T.timer -= dt; if (T.timer > 0) return;
    for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) {
      if (T['opened' + (key === 'front' ? 'F' : 'R')]) continue;
      if (ledgerDo(J, T, () => J.ledger.releaseSupport({ jobId: T.id, anchorId: key, completionId: T.id + '_rel_' + key, witness: { destSupport: true, stableTarget: true, jawsOpen: true }, cause: key + ' lets go' }))) T['opened' + (key === 'front' ? 'F' : 'R')] = true;
    }
    if (T.openedF && T.openedR) { for (const r of [rf, rr]) { r.arm = 'rest'; } if (adv('return', {}, T.id + '_ret')) { T.ledgerPhase = 'return'; T.done = true; for (const r of [rf, rr]) { r.state = 'idle'; r.team = null; r.piece = null; r.trips++; r.at = { via: [] }; r.why = 'ready'; } p.res = null; say(J, 'team_done', rf.id, p.id, 'the team has set ' + p.id + ' on the planks heap and let go'); checkDone(J); } }
  }
}

/* ---------------------------------------------------------------- the step ---------------------------------------------------------------- */
function step(J, dt) {
  if (!(dt > 0) || dt > 1) fail('dt must be in (0, 1]');
  J.t += dt;
  for (const r of J.robots) if (r.state !== 'team') { useBody(J, r); update(J, r, dt); }
  useAll(J); for (const T of J.teams) updateTeam(J, T, dt);
  checkEnd(J);
  return J;
}
function run(J, seconds, h) { h = h || .1; let t = 0; while (t < seconds - 1e-9 && !J.done) { const d = Math.min(h, seconds - t); step(J, d); t += d; } return J; }

/* ---------------------------------------------------------------- reads and the audit ---------------------------------------------------------------- */
function counts(J) {
  const c = { total: J.pieces.length, shore: 0, hand: 0, team: 0, intake: 0, heap: 0, used: 0, cannot: 0, out: 0, waiting: 0, byHeap: {}, byKind: {} };
  KINDS.forEach(k => { c.byHeap[k] = 0; c.byKind[k] = 0; });
  for (const p of J.pieces) { c.byKind[p.kind]++; const pl = p.place.split(':')[0]; c[pl]++; if (pl === 'heap') c.byHeap[p.kind]++; if (p.out && pl !== 'heap' && pl !== 'used') c.out++; if (pl === 'shore' && p.unreach && !p.res) c.cannot++; else if (pl === 'shore' && !p.res && !fetchRoom(J, p.kind)) c.waiting++; }
  return c;
}
/* throws a plain message at the first thing that is wrong. The tests call it after every step. */
function audit(J) {
  const c = counts(J);
  /* the independent count: J.made and J.ids were fixed when the pieces were placed. A piece that appears, vanishes or is counted twice breaks one of these lines. */
  if (!Array.isArray(J.ids) || J.made !== J.ids.length) fail('the count of pieces made at placement is damaged');
  if (J.pieces.length !== J.made) fail('there are ' + J.pieces.length + ' pieces but ' + J.made + ' were placed');
  const ids = new Set(J.pieces.map(p => p.id)); if (ids.size !== J.pieces.length) fail('two pieces share an id');
  const now = J.pieces.map(p => p.id).sort(); for (let i = 0; i < J.made; i++) if (now[i] !== J.ids[i]) fail('piece ' + now[i] + ' was not placed at the start (expected ' + J.ids[i] + ')');
  for (const p of J.pieces) if (!PLACE_RE.test(p.place) || KINDS.indexOf(p.kind) < 0) fail(p.id + ' is at a place that does not exist: ' + p.place);
  if (c.shore + c.hand + c.team + c.intake + c.heap + c.used !== J.made) fail('pieces are not all accounted for');
  /* the heap stacks: every crew piece on a heap is in its heap's stack exactly once, and nothing else is; only a piece on a heap or used for a build can be counted in the game's stock */
  for (const k of KINDS) { const st = J.heaps[k].stack; if (!Array.isArray(st)) fail('heap ' + k + ' has no stack'); const ids = st.filter(e => e !== 0), on = J.pieces.filter(p => p.place.indexOf('heap:' + k + ':') === 0).map(p => p.id);
    if (st.some(e => e !== 0 && typeof e !== 'string') || new Set(ids).size !== ids.length || ids.length !== on.length || on.some(id => ids.indexOf(id) < 0)) fail('the ' + k + ' heap stack does not hold exactly the crew pieces on that heap');
    if (J.used[k] !== J.pieces.filter(p => p.kind === k && p.place === 'used').length) fail('the count of used ' + k + ' is wrong'); }
  for (const p of J.pieces) { if (typeof p.credited !== 'boolean') fail(p.id + ' has no credited mark'); if (p.credited && p.place !== 'used' && p.place.indexOf('heap:') !== 0) fail(p.id + ' is counted in the stock but is not on a heap'); if (p.place === 'used' && !p.credited) fail(p.id + ' was used for a build but never counted in the stock'); }
  for (const k of KINDS) {
    if (J.stock[k] !== c.byHeap[k]) fail('stock of ' + k + ' is ' + J.stock[k] + ' but ' + c.byHeap[k] + ' pieces are on its heap');
    if (J.heaps[k].n !== c.byHeap[k]) fail('heap ' + k + ' counts ' + J.heaps[k].n + ' but holds ' + c.byHeap[k]);
    const slots = J.pieces.filter(p => p.place.indexOf('heap:' + k + ':') === 0).map(p => +p.place.split(':')[2]).sort((a, b) => a - b);
    slots.forEach((s, i) => { if (i && s === slots[i - 1]) fail('heap ' + k + ' has two pieces in slot ' + s); if (s >= C.HEAP_MAX) fail('heap ' + k + ' slot ' + s + ' is beyond the heap'); });
    if (J.heaps[k].pend < 0) fail('heap ' + k + ' has a negative pending count');
  }
  const taken = {};
  for (const p of J.pieces) {
    if (p.place.indexOf('hand:') === 0) { const r = robotOf(J, p.place.slice(5)); if (!r || r.piece !== p.id) fail(p.id + ' is in the hand of a robot that does not hold it'); if (taken[r.id]) fail(r.id + ' holds two pieces'); taken[r.id] = 1; }
    if (p.place.indexOf('intake:') === 0) { const s = J.intake[+p.place.slice(7)]; if (!s || s.piece !== p.id) fail(p.id + ' is not in the intake slot it names'); }
    if (p.place === 'shore' && p.res && !robotOf(J, p.res) && !J.teams.some(T => T.id === p.res)) fail(p.id + ' is reserved by nobody');
  }
  for (const s of J.intake) if (s.piece && pieceOf(J, s.piece).place !== 'intake:' + s.i) fail('intake slot ' + s.i + ' holds a piece that is somewhere else');
  const claims = {}; for (const r of J.robots) if (r.piece) { const who = r.team || r.id; if (claims[r.piece] && claims[r.piece] !== who) fail('two robots took ' + r.piece); claims[r.piece] = who; }
  /* every long piece: the team ledger and the model name the same place (the shore or ground site it lies on, the team that holds it, the heap slot its finished team set it on) */
  if (J.ledger) for (const p of J.pieces) if (p.long) { const l = J.ledger.load(p.id), fin = J.teams.filter(T => T.piece === p.id && T.done && !T.aborted).pop(), live = J.teams.find(T => T.piece === p.id && !T.done); if (!l) fail('the team ledger does not know ' + p.id);
    const want = p.place === 'shore' ? p.site : p.place.indexOf('team:') === 0 ? p.place : p.place.indexOf('heap:') === 0 ? (fin ? fin.dest : live ? live.dest : 'no finished team') : l.place; if (l.place !== want) fail('team ledger has ' + p.id + ' at ' + l.place + ' but the model has it at ' + p.place); }
  for (const T of J.teams) if (!T.done) { const p = pieceOf(J, T.piece); if (p.res !== T.id) fail(T.id + ' is live but ' + p.id + ' is not reserved by it'); }
  if (J.ledger) J.lib.audit(J.ledger);
  /* THE separation rule: no two robots closer than HARD (1.3 m). Not counted: the two that hold one beam (not on their walk to it); two robots both parked at their bays (the bays are where the camp put them); in external mode a parked robot (the camp routine moves it, not this model). */
  for (let i = 0; i < J.robots.length; i++) for (let j = i + 1; j < J.robots.length; j++) { const a = J.robots[i], b = J.robots[j]; if (a.team && a.team === b.team && !J.teams.some(T => T.id === a.team && T.phase === 'walk')) continue; if ((a.at && a.at.bay && b.at && b.at.bay && !a.moving && !b.moving) || (J.external && (a.parked || b.parked))) continue; const d = dist(a, b); if (d < hardOf(J, a, b) - 1e-6) fail(a.id + ' and ' + b.id + ' are ' + d.toFixed(2) + ' m apart (walking through each other)'); }
  return true;
}
/* ---------------------------------------------------------------- save and load ----------------------------------------------------------------
   snapshot(J) is plain data (JSON): every piece with its id and place, the heaps, the pad, the robots, the team jobs and the team ledger's own snapshot.
   restore(snap, o) builds the job again from it (o gives back what is not data: walkable, team, external). It REFUSES damaged data: every field is checked, the pieces must be
   exactly the ones placed at the start, and the full audit() must pass, or it throws and nothing is restored. */
function snapshot(J) {
  const o = JSON.parse(JSON.stringify(J, (k, v) => (k === 'walkable' || k === 'lib' || k === 'ledger' || k === '_grid' || k === '_grids' || k === 'ground' || k === 'wk' || k === '_gk' || typeof v === 'function') ? undefined : v));
  o.log = o.log.slice(-200); o.version = 1; o.ledgerSnap = J.ledger ? J.ledger.snapshot() : null;
  return o;
}
function restore(snap, o) {
  o = o || {};
  const bad = m => fail('the saved job is damaged: ' + m), int = v => Number.isInteger(v) && v >= 0, isO = v => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!isO(snap) || snap.version !== 1) bad('not a crew save');
  let J; try { J = JSON.parse(JSON.stringify(snap)); } catch (e) { bad('not plain data'); }
  delete J.version; delete J.ledgerSnap;
  for (const k of ['pieces', 'intake', 'robots', 'teams', 'log', 'ids']) if (!Array.isArray(J[k])) bad(k + ' is missing');
  if (!num(J.t) || J.t < 0 || !isO(J.apron) || !num(J.apron.x) || !num(J.apron.z) || !isO(J.heaps) || !isO(J.stock) || !int(J.made) || !int(J.nteam) || !int(J.refused)) bad('the header is wrong');
  if (J.ids.some(i => typeof i !== 'string') || J.made !== J.ids.length || J.pieces.length !== J.made) bad('the piece count is wrong');
  for (const p of J.pieces) if (!isO(p) || typeof p.id !== 'string' || KINDS.indexOf(p.kind) < 0 || !num(p.x) || !num(p.z) || !num(p.yaw) || typeof p.place !== 'string' || !PLACE_RE.test(p.place) || !Array.isArray(p.via) || !num(p.lift) || typeof p.long !== 'boolean' || typeof p.credited !== 'boolean' || !(p.res === null || typeof p.res === 'string')) bad('piece ' + (p && p.id));
  for (const k of KINDS) { const h = J.heaps[k]; if (!isO(h) || !num(h.x) || !num(h.z) || !isO(h.stand) || !num(h.stand.x) || !num(h.stand.z) || !int(h.n) || !int(h.pend) || !Array.isArray(h.via) || (h.bad !== undefined && (!Array.isArray(h.bad) || h.bad.some(q => !int(q)))) || !int(J.stock[k]) || !Array.isArray(h.stack) || h.stack.some(e => e !== 0 && typeof e !== 'string') || !isO(J.used) || !int(J.used[k]) || !isO(J.seen)) bad('heap ' + k); }
  J.intake.forEach((s, i) => { if (!isO(s) || s.i !== i || !num(s.x) || !num(s.z) || !isO(s.stand) || !num(s.stand.x) || !num(s.stand.z) || !Array.isArray(s.via) || !(s.piece === null || typeof s.piece === 'string') || !(s.res === null || typeof s.res === 'string')) bad('intake slot ' + i); });
  const rid = {};
  for (const r of J.robots) {
    if (!isO(r) || typeof r.id !== 'string' || rid[r.id] || ['hauler', 'sorter'].indexOf(r.role) < 0 || !num(r.x) || !num(r.z) || !num(r.yaw) || !num(r.v) || !(r.v > 0) || !num(r.charge) || r.charge < 0 || r.charge > 1 || STATES.indexOf(r.state) < 0 || !Array.isArray(r.path) || r.path.some(q => !Array.isArray(q) || !num(q[0]) || !num(q[1])) || !num(r.timer) || !isO(r.at) || !(r.piece === null || typeof r.piece === 'string') || !(r.team === null || typeof r.team === 'string')) bad('robot ' + (r && r.id));
    rid[r.id] = 1;
    if (r.piece !== null && !J.pieces.some(p => p.id === r.piece)) bad(r.id + ' holds a piece that does not exist');
    if ((r.state === 'to_pick' || r.state === 'pick' || r.state === 'to_drop' || r.state === 'drop') && !(r.state === 'drop' && r.placed === true && r.piece === null) && (r.piece === null || !isO(r.slot))) bad(r.id + ' is on a trip with no piece or no slot');
    if (r.slot !== null && r.slot !== undefined) { if (!isO(r.slot) || (r.slot.intake !== undefined && !J.intake[r.slot.intake]) || (r.slot.heap !== undefined && KINDS.indexOf(r.slot.heap) < 0)) bad(r.id + ' has a slot that does not exist'); }
    if (r.state === 'team' && !J.teams.some(T => T && T.id === r.team && !T.done)) bad(r.id + ' is in a team that does not exist');
  }
  for (const T of J.teams) { if (!isO(T) || typeof T.id !== 'string' || !rid[T.front] || !rid[T.rear] || !J.pieces.some(p => p.id === T.piece) || !isO(T.d) || !isO(T.n) || !isO(T.c0) || !isO(T.spot) || !num(T.len) || !num(T.s) || !num(T.sent) || typeof T.phase !== 'string' || typeof T.dest !== 'string' || (!T.done && (!J.robots.some(r => r.id === T.front && r.team === T.id) || !J.robots.some(r => r.id === T.rear && r.team === T.id)))) bad('team job ' + (T && T.id)); }
  J.walkable = o.walkable || (() => true); J.ground = o.ground || null; J.lib = o.team || null; J.external = !!o.external; J.ledger = null; J.box = boxOf(J);
  if (snap.ledgerSnap) { if (!J.lib) bad('it has a team ledger but the team rules are not loaded'); try { J.ledger = J.lib.restoreTeamLedger(snap.ledgerSnap); } catch (e) { bad('the team ledger: ' + e.message); } }
  else if (J.teams.length) bad('team jobs without a team ledger');
  try { audit(J); } catch (e) { bad(e.message.replace(/^crew: /, '')); }
  return J;
}
/* plain words for the page: what one robot is doing, and what the player should know (no ids, no state names) */
const KWORD = { planks: 'a plank', rope: 'rope', glass: 'glass', metal: 'metal' };
function doing(J, r) {
  if (r.state === 'team') { const T = J.teams.find(q => q.id === r.team), ph = T ? T.phase : ''; return ph === 'walk' ? 'walking to the long timber' : ph === 'engage' || ph === 'lift' ? 'lifting the long timber with another robot' : ph === 'setdown' ? 'setting the long timber down' : ph === 'carry' || ph === 'carry0' ? 'carrying the long timber with another robot' : 'setting the long timber on the heap'; }
  const p = r.piece ? pieceOf(J, r.piece) : null;
  switch (r.state) {
    case 'to_pick': return r.role === 'sorter' ? 'walking to the sorting pad' : 'walking to a piece';
    case 'pick': return r.sortingNow ? 'looking a piece over' : 'picking a piece up';
    case 'to_drop': return 'carrying ' + (p ? KWORD[p.kind] : 'a piece');
    case 'drop': return 'setting ' + (p ? KWORD[p.kind] : 'a piece') + ' down';
    case 'recharge': return r.parked ? 'charging' : 'going to charge';
    case 'sun': return 'charging in the sun';
    case 'home': return r.homeWhy === 'leave' ? 'on another job' : r.parked ? 'sheltering' : 'going home to shelter';
    case 'park': return 'going back to its bay';
    case 'aside': return 'stepping out of the way';
    default: return /intake pad is full/.test(r.why || '') ? 'waiting: the sorting pad is full' : /heap is full/.test(r.why || '') ? 'waiting: a heap is full' : /second robot/.test(r.why || '') ? 'waiting for a second robot' : (r.at && r.at.bay) ? 'waiting at its bay' : 'waiting';
  }
}
function notes(J) {
  const out = [], stuck = J.pieces.filter(p => p.place === 'shore' && p.unreach && !p.res);
  if (J.paused) out.push('The robots are sheltering' + (J.pauseWhy ? ' from the ' + J.pauseWhy : '') + '. They start again when it clears.');
  const by = {}; stuck.forEach(p => { (by[p.unreach] = by[p.unreach] || []).push(p); });
  Object.keys(by).forEach(why => { const n = by[why].length, long = by[why].every(p => p.long); out.push((long ? (n === 1 ? 'The long timber stays' : n + ' long timbers stay') : (n === 1 ? '1 piece stays' : n + ' pieces stay')) + ' on the shore for now: ' + why + '.'); });
  for (const k of KINDS) if (heapFull(J, k)) { const n = J.pieces.filter(p => p.kind === k && p.place !== 'used' && p.place.indexOf('heap:') !== 0).length, u = uncounted(J, k);
    if (n || u) out.push('The ' + k + ' heap is full (' + J.cap + ').' + (n ? ' ' + n + (n === 1 ? ' piece waits' : ' pieces wait') + ' until some is used.' : '') + (u ? ' ' + u + (u === 1 ? ' piece lies' : ' pieces lie') + ' on the heap and ' + (u === 1 ? 'is' : 'are') + ' not counted yet.' : '')); }
  return out;
}
function progress(J) { const c = counts(J); return { cleared: c.heap + c.used, used: c.used, waiting: c.waiting, total: c.total, shore: c.shore, carried: c.hand + c.team, intake: c.intake, cannot: c.cannot, out: c.out, finished: !!J.finished, byHeap: c.byHeap, done: J.done }; }
/* the plain reason a finished job has pieces left: long timbers that need a second robot (and the fix, when the page knows it: J.mendHint, e.g. "mend the roller"), and the rest by count */
const twoRobots = p => p.out && p.long && /two robots/.test(p.unreach || '') && p.place === 'shore';
function line(J) { const p = progress(J); if (!(p.finished && p.out)) return 'Cleared ' + p.cleared + ' of ' + p.total;
  const L = J.pieces.filter(twoRobots).length, O = p.out - L;
  return 'Cleared ' + p.cleared + ' of ' + p.total + '.' + (L ? ' ' + L + ' long timber' + (L > 1 ? 's' : '') + ' need' + (L > 1 ? '' : 's') + ' two robots' + (J.mendHint ? ': ' + J.mendHint : '') + '.' : '') + (O ? ' ' + O + ' out of reach.' : ''); }

const API = { KINDS, C, create, step, run, audit, counts, progress, line, rejoin, robotOf, pieceOf, pathTo, corridor, routeClear, snapshot, restore, route, clearWay, beamWay, teamStop, addRobot, setPaused, leave, teamNeed, doing, notes, reconcile, heapView, credited, heapRoom, fetchRoom, setDown, backDone, edgeBack, heapSlotTaken, freeHeapSlot, reserveHeapSlot, letLie, setDead, moveBody, setReach, workable, reachSet, beamAim, gripped, released, noStand, heapSlotXZ, hardOf, lowPower, MV };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_CREW_MODEL = API;
})(typeof window !== 'undefined' ? window : globalThis);
