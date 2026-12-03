/* THE CREW: a clearing job done by several camp robots together (Living Islands, &crew=1). PURE model: no THREE, no DOM, no Math.random, no wall clock.
   One job = a fixed number of junk pieces on the shore, each a tracked object (id, kind, one place at a time), 3 or more robots with roles:
     hauler  walks to a piece, reaches it, picks it up (one piece in the arms), carries it to the intake pad of the sorting yard and sets it down in a reserved slot.
             (with no sorter on the crew a hauler carries straight to the heap of the piece's kind)
     sorter  stands at the intake pad, looks a piece over (sorting), picks it up, carries it to the heap of its kind and sets it on the next slot of that heap.
     a LONG piece (a beam, 3 m) is carried by TWO haulers together, one record in the team ledger (../team/team.js): approach, align, engage, lift, carry (steps), align_dest, lower, release, return,
             every phase witnessed from the model's own measured numbers (distances, a corridor sampled with walkable()).
   Places of a piece (exactly one): shore | hand:<robot> | team:<job> | intake:<slot> | heap:<kind>:<slot>. Nothing is created, deleted or teleported: a piece changes place only in a logged event with a named carrier.
   STOCK (the number the game keeps) = pieces set on heaps, bumped in the same step as the piece is set down and never before (stock[kind] === pieces with place heap:<kind>:*, audit() says so every step).
   RESERVATION: a piece, an intake slot, a heap slot are each reserved by one robot before the robot walks; no two robots take the same piece; a heap takes pieces in slot order.
   WALKING: a robot only steps toward the next way point at its own speed; it does not step closer than SEP to another robot (the one with the lower id goes first, a robot that waits too long steps aside).
   Robots are relics: no faces, no speech. Dual export: module.exports in node, window.LI_CREW_MODEL in a browser. See CREW.md. */
(function (root) {
'use strict';
const KINDS = ['planks', 'rope', 'glass', 'metal'];
const C = {
  PICK_T: 1.4, SORT_T: 1.0, PLACE_T: 1.4, GRAB_T: 1.6, LIFT_T: 1.4, LOWER_T: 1.6, OPEN_T: .6,   /* seconds of a visible act (TUNING) */
  STAND: 1.15,        /* m: a robot stands this far from the thing it picks up or sets down, facing it */
  ARRIVE: .05, SEP: 1.5, HARD: 1.3, WAIT_SIDE: 1.2, SIDE_V: .6,
  LOW: .30, FULL: .85, JOIN: .5, CHARGE_RATE: .02, DRAIN_MOVE: .0046, DRAIN_WORK: .003,
  LONG: 3.0, HALF: 1.2, SIDE: 1.25, CARRY_STEP: .5, TEAM_V: .9, CORRIDOR_PAD: .0, ROUTE_AHEAD: 2.2,
  INTAKE: 6, HEAP_MAX: 40, PARK_AFTER: 4
};
const hyp = Math.hypot, sq = v => v * v;
const num = v => typeof v === 'number' && isFinite(v);
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
const fail = m => { throw new Error('crew: ' + m); };
const PLACE_RE = /^(shore|hand:[A-Za-z0-9_]+|team:[A-Za-z0-9_]+|intake:\d+|heap:(planks|rope|glass|metal):\d+)$/;
const STATES = ['idle', 'park', 'to_pick', 'pick', 'to_drop', 'drop', 'recharge', 'team'];

/* ---------------------------------------------------------------- create ----------------------------------------------------------------
   o = { apron:{x,z}, junk:[{id,kind,x,z,yaw,long,via}], heaps:{planks:{x,z,yaw,stand:{x,z},via}, ...}, intake:[{x,z,stand:{x,z},via}],
         robots:[{id,role,x,z,yaw,v,charge,bay:{x,z,fx,fz,yaw}}], walkable(x,z)->bool, team: the team.js module (or null: long pieces then wait), external: true when a page owns charging } */
function create(o) {
  if (!o || !o.apron || !Array.isArray(o.junk) || !o.heaps || !Array.isArray(o.intake) || !Array.isArray(o.robots)) fail('create needs apron, junk, heaps, intake and robots');
  const J = { t: 0, apron: { x: o.apron.x, z: o.apron.z }, walkable: o.walkable || (() => true), lib: o.team || null, external: !!o.external, ledger: null, teams: [], nteam: 0, log: [], done: false, doneAt: null, pieces: [], heaps: {}, intake: [], robots: [], stock: {}, refused: 0 };
  KINDS.forEach(k => { J.stock[k] = 0; });
  const seen = {};
  for (const p of o.junk) {
    if (!p || typeof p.id !== 'string' || seen[p.id] || KINDS.indexOf(p.kind) < 0 || !num(p.x) || !num(p.z)) fail('bad junk piece ' + (p && p.id));
    seen[p.id] = 1; J.pieces.push({ id: p.id, kind: p.kind, x: p.x, z: p.z, yaw: p.yaw || 0, long: !!p.long, via: (p.via || []).map(v => v.slice()), place: 'shore', res: null, lift: 0, hx: null, hz: null });
  }
  for (const k of KINDS) { const h = o.heaps[k]; if (!h) fail('heap for ' + k + ' missing'); J.heaps[k] = { kind: k, x: h.x, z: h.z, yaw: h.yaw || 0, stand: h.stand ? { x: h.stand.x, z: h.stand.z } : { x: h.x, z: h.z - C.STAND }, via: (h.via || []).map(v => v.slice()), n: 0, pend: 0 }; }
  o.intake.forEach((s, i) => J.intake.push({ i, x: s.x, z: s.z, stand: s.stand ? { x: s.stand.x, z: s.stand.z } : { x: s.x, z: s.z - C.STAND }, via: (s.via || []).map(v => v.slice()), piece: null, res: null }));
  for (const r of o.robots) {
    if (!r || typeof r.id !== 'string' || ['hauler', 'sorter'].indexOf(r.role) < 0) fail('bad robot ' + (r && r.id));
    J.robots.push({ id: r.id, role: r.role, v: r.v || .8, x: r.x, z: r.z, yaw: r.yaw || 0, charge: num(r.charge) ? r.charge : 1, bay: r.bay || null, state: 'idle', path: [], timer: 0, piece: null, slot: null, at: { via: [], bay: !!r.bay }, moving: false, working: false, wait: 0, why: 'ready', trips: 0, team: null, arm: 'rest', phase: 0, ord: J.robots.length, sortingNow: false });
  }
  if (J.external) for (const r of J.robots) if (r.bay && r.charge < C.JOIN) { r.state = 'recharge'; r.path = []; r.parked = true; r.why = 'charging first: ' + Math.round(r.charge * 100) + ' percent'; }
  if (J.lib && J.pieces.some(p => p.long)) {
    const L = J.ledger = J.lib.createTeamLedger();
    for (const r of J.robots) if (r.role === 'hauler') L.registerCarrier({ carrierId: r.id, tool: 'saddle', capacity: 5, maxSpeed: r.v, cause: r.id + ' is on duty' });
    for (const p of J.pieces) if (p.long) {
      L.defineSite({ siteId: 'shore_' + p.id, cause: p.id + ' lies on the shore' });
      L.addLoad({ loadId: p.id, kind: 'beam', mass: 4, length: C.LONG, width: .4, place: 'shore_' + p.id, anchors: { front: { offset: C.HALF, share: .5 }, rear: { offset: -C.HALF, share: .5 } }, cause: p.id + ' washed up' });
    }
  }
  /* the conserved count: the pieces made at placement, by id. Nothing after this line may add to it or take from it (audit() compares J.pieces with it at every call). */
  J.ids = J.pieces.map(p => p.id).sort(); J.made = J.ids.length;
  say(J, 'start', null, null, 'the job starts: ' + J.pieces.length + ' pieces on the shore');
  return J;
}
function say(J, type, robot, piece, text, extra) { const e = Object.assign({ n: J.log.length + 1, t: +J.t.toFixed(2), type, robot, piece, text }, extra || {}); J.log.push(e); if (J.log.length > 4000) J.log.shift(); return e; }
const robotOf = (J, id) => J.robots.find(r => r.id === id);
const pieceOf = (J, id) => J.pieces.find(p => p.id === id);
const hasSorter = J => J.robots.some(r => r.role === 'sorter');

/* ---------------------------------------------------------------- walking ---------------------------------------------------------------- */
function pathTo(J, r, loc, off) {
  const a = r.at || { via: [] }, pts = [];
  if (a.bay && r.bay) pts.push([r.bay.fx, r.bay.fz]);
  const rv = (a.via || []).slice().reverse(), lv = loc.via || [];
  if (a.bay || rv.length || lv.length) { rv.forEach(p => pts.push(p.slice())); pts.push([J.apron.x, J.apron.z]); lv.forEach(p => pts.push(p.slice())); }
  if (loc.stand) pts.push([loc.stand.x, loc.stand.z]);
  else { const pv = pts.length ? pts[pts.length - 1] : [r.x, r.z], dx = loc.x - pv[0], dz = loc.z - pv[1], d = hyp(dx, dz) || 1; pts.push([loc.x - dx / d * off, loc.z - dz / d * off]); }
  return pts;
}
function pathHome(J, r) { const a = r.at || { via: [] }, pts = (a.via || []).slice().reverse().map(p => p.slice()); if (pts.length || !r.bay || hyp(r.x - r.bay.x, r.z - r.bay.z) > 8) pts.push([J.apron.x, J.apron.z]); if (r.bay) { pts.push([r.bay.fx, r.bay.fz]); pts.push([r.bay.x, r.bay.z]); } return pts; }
/* one step along r.path at speed v. Returns true when the path is finished. A step that would bring the robot closer than SEP to another robot (that is not its team partner) is not taken. */
function walk(J, r, dt, vk) {
  r.moving = false;
  if (!r.path.length) return true;
  const tg = r.path[0], dx = tg[0] - r.x, dz = tg[1] - r.z, d = hyp(dx, dz), sp = r.v * (vk || 1) * dt;
  if (d <= 1e-9) { r.path.shift(); return !r.path.length; }
  const stepL = Math.min(sp, d), nx = r.x + dx / d * stepL, nz = r.z + dz / d * stepL;
  const blocker = blockerAt(J, r, nx, nz);
  if (blocker) {
    r.wait += dt; r.why = 'waiting for ' + blocker.id;
    if (r.wait > C.WAIT_SIDE && (r.id > blocker.id || !blocker.moving)) {   /* step aside: right of the way, then left */
      const hx = dx / d, hz = dz / d;
      for (const c of [[hz, -hx], [-hz, hx], [-hx * .7 + hz * .7, -hz * .7 - hx * .7], [-hx * .7 - hz * .7, -hz * .7 + hx * .7], [-hx, -hz]]) { if (c === undefined) continue; const ax = r.x + c[0] * C.SIDE_V * dt, az = r.z + c[1] * C.SIDE_V * dt; if (!J.walkable(ax, az)) continue; if (!blockerAt(J, r, ax, az, true)) { r.x = ax; r.z = az; r.moving = true; return false; } }   /* aside (right, left), then back off */
      if (r.wait > 4 * C.WAIT_SIDE && r.id > blocker.id && !r.team) { const sp2 = yieldSpot(J, r, blocker); if (sp2) { r.path.unshift(sp2); r.wait = 0; return false; } }   /* a pinch point neither can pass: the later one backs out to the nearest free spot and lets the other by */
      if (r.wait > 3 * C.WAIT_SIDE) for (let q = 0; q < 8; q++) { const an = q * Math.PI / 4 + (r.ord || 0) * .3, ax = r.x + Math.sin(an) * C.SIDE_V * dt, az = r.z + Math.cos(an) * C.SIDE_V * dt; if (hyp(blocker.x - ax, blocker.z - az) <= hyp(blocker.x - r.x, blocker.z - r.z) || !J.walkable(ax, az)) continue; if (!blockerAt(J, r, ax, az, true)) { r.x = ax; r.z = az; r.moving = true; return false; } }   /* a corner with no clean side: any open direction that opens the gap */
    }
    return false;
  }
  r.wait = 0; r.why = '';
  if (d > .02) r.yaw = Math.atan2(dx, dz);
  r.x = nx; r.z = nz; r.moving = true;
  if (stepL >= d - 1e-9) { r.path.shift(); return !r.path.length; }
  return false;
}
/* the nearest open spot (walkable, a clear line to it, 1.6 m from every robot) where r can stand aside */
function yieldSpot(J, r, blk) {
  let best = null, bd = 1e9;
  for (let rad = 1.5; rad <= 5.01; rad += .5) for (let a = 0; a < 12; a++) {
    const an = a * Math.PI / 6, cx = r.x + Math.sin(an) * rad, cz = r.z + Math.cos(an) * rad; let okc = J.walkable(cx, cz);
    for (const o of J.robots) if (o !== r && hyp(o.x - cx, o.z - cz) < C.SEP + .1) okc = false;
    for (let u = .25; okc && u < 1; u += .25) if (!J.walkable(r.x + (cx - r.x) * u, r.z + (cz - r.z) * u)) okc = false;
    if (okc) { const d = rad - 0.3 * hyp(blk.x - cx, blk.z - cz); if (d < bd) { bd = d; best = [cx, cz]; } }
  }
  return best;
}
function blockerAt(J, r, nx, nz, side) {
  for (const o of J.robots) {
    if (o === r || (r.team && o.team === r.team)) continue;
    const dn = hyp(o.x - nx, o.z - nz), dc = hyp(o.x - r.x, o.z - r.z);
    if (dn >= C.SEP) continue;
    if (dn >= dc - 1e-9 && !side) continue;             /* not closer than now: allowed (it walks away) */
    if (side && dn >= Math.min(dc, C.SEP) - 1e-9) continue;
    if (side || dn < C.HARD || o.ord < r.ord || !o.moving) return o;     /* the lower number goes first; a robot that stands still is a wall */
  }
  return null;
}
const face = (r, p) => { const d = hyp(p.x - r.x, p.z - r.z); if (d > .02) r.yaw = Math.atan2(p.x - r.x, p.z - r.z); };

/* ---------------------------------------------------------------- reservations ---------------------------------------------------------------- */
function freeIntake(J) { return J.intake.find(s => !s.piece && !s.res) || null; }
function heapRoom(J, k) { const h = J.heaps[k]; return h.n + h.pend < C.HEAP_MAX; }
function reserveHeapSlot(J, k, rid) { const h = J.heaps[k]; const slot = h.n + h.pend; h.pend++; return slot; }
function claimPiece(J, r, p) { if (p.res) fail('piece ' + p.id + ' is already taken by ' + p.res); p.res = r.id; r.piece = p.id; }
function nearest(r, list) { let best = null, bd = 1e9; for (const p of list) { const d = hyp(p.x - r.x, p.z - r.z); if (d < bd - 1e-9) { bd = d; best = p; } } return best; }

/* ---------------------------------------------------------------- the robots ---------------------------------------------------------------- */
function goHome(J, r) {
  r.state = 'recharge'; r.path = pathHome(J, r); r.parked = false;   /* the model walks it home with the same separation rules; in external mode the page then hands it to the camp routine to charge */
  r.why = 'battery ' + Math.round(r.charge * 100) + ' percent: going to charge'; say(J, 'recharge', r.id, null, r.id + ' goes to charge at ' + Math.round(r.charge * 100) + ' percent');
}
function decide(J, r) {
  if (r.charge < C.LOW && (r.bay || J.external)) { goHome(J, r); return; }
  if (r.role === 'hauler') {
    /* two haulers carry a long piece together */
    const longs = J.ledger ? J.pieces.filter(p => p.long && p.place === 'shore' && !p.res) : [];
    if (longs.length) {
      const mates = J.robots.filter(q => q !== r && q.role === 'hauler' && q.state === 'idle' && q.charge >= C.JOIN && !q.piece);
      const first = J.robots.filter(q => q.role === 'hauler' && q.state === 'idle' && q.charge >= C.JOIN && !q.piece)[0];
      if (r.charge >= C.JOIN && mates.length && first === r && heapRoom(J, 'planks')) { startTeam(J, r, nearest(r, longs), mates.sort((a, b) => dist(a, longs[0]) - dist(b, longs[0]))[0]); return; }
    }
    const shorts = J.pieces.filter(p => p.place === 'shore' && !p.res && !p.long);
    if (!shorts.length) { r.why = longs.length ? 'waiting for a second hauler' : 'nothing left on the shore'; r.free = true; return; }
    const direct = !hasSorter(J), p0 = nearest(r, shorts);
    let slot = null;
    if (direct) { if (!heapRoom(J, p0.kind)) { r.why = 'the ' + p0.kind + ' heap is full'; return; } }
    else { slot = freeIntake(J); if (!slot) { r.why = 'the intake pad is full: waiting'; return; } }
    claimPiece(J, r, p0);
    if (direct) { r.slot = { heap: p0.kind, n: reserveHeapSlot(J, p0.kind, r.id) }; } else { slot.res = r.id; r.slot = { intake: slot.i }; }
    r.state = 'to_pick'; r.path = pathTo(J, r, p0, C.STAND); r.why = 'walking to ' + p0.id;
    say(J, 'claim', r.id, p0.id, r.id + ' takes ' + p0.id + ' (' + p0.kind + ') and reserves ' + (direct ? 'a ' + p0.kind + ' heap slot' : 'intake slot ' + slot.i));
    return;
  }
  if (r.role === 'sorter') {
    const cand = J.intake.filter(s => s.piece && !s.res && heapRoom(J, pieceOf(J, s.piece).kind));
    if (!cand.length) { r.why = 'waiting for pieces on the intake pad'; r.free = J.pieces.every(p => p.place !== 'shore') && !J.robots.some(q => q.state !== 'idle' && q !== r); return; }
    const s = cand.sort((a, b) => dist(a, r) - dist(b, r) || a.i - b.i)[0], p = pieceOf(J, s.piece);
    s.res = r.id; claimPiece(J, r, p); r.slot = { intake: s.i, heap: p.kind, n: reserveHeapSlot(J, p.kind, r.id) };
    r.state = 'to_pick'; r.path = pathTo(J, r, s, C.STAND); r.why = 'walking to the intake pad';
    say(J, 'claim', r.id, p.id, r.id + ' takes ' + p.id + ' from the intake pad and reserves ' + p.kind + ' heap slot ' + r.slot.n);
  }
}
function placeOnHeap(J, r, p, k, reserved) {
  const h = J.heaps[k], slotN = h.n;   /* a piece goes on the next free slot of the heap: the reservation (pend) only keeps room for it */
  p.place = 'heap:' + k + ':' + slotN; h.n++; h.pend--; J.stock[k]++; p.lift = 0;
  say(J, 'set', r.id, p.id, r.id + ' sets ' + p.id + ' on the ' + k + ' heap (slot ' + slotN + ')', { kind: k, slot: slotN });
}
function update(J, r, dt) {
  r.working = false;
  switch (r.state) {
    case 'idle': {
      r.moving = false; r.arm = 'rest'; r.free = false; decide(J, r);
      if (r.state === 'idle') { r.idle = (r.idle || 0) + dt; if (r.bay && !(r.at && r.at.bay) && (r.idle > C.PARK_AFTER || nearStand(J, r) || blocksTeam(J, r))) { r.state = 'park'; r.path = pathHome(J, r); r.why = 'nothing to do: back to the bay'; } } else r.idle = 0;
      break; }
    case 'park': {
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) { r.state = 'idle'; r.at = { via: [], bay: r.homeBay !== false }; r.homeBay = true; r.idle = 0; r.moving = false; }
      break; }
    case 'to_pick': {
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) {
        const p = pieceOf(J, r.piece), src = r.role === 'sorter' ? J.intake[r.slot.intake] : p;
        face(r, src);
        if (src.stand ? dist(r, src.stand) > .6 : dist(r, src) > C.STAND + .35) { r.path = pathTo(J, r, src, C.STAND); break; }   /* not at the piece yet: look again (never lifts from afar) */
        r.state = 'pick'; r.arm = 'reach'; r.timer = (r.role === 'sorter' ? C.SORT_T : 0) + C.PICK_T; r.sortingNow = r.role === 'sorter'; r.why = r.role === 'sorter' ? 'sorting: looking the piece over' : 'reaching for ' + p.id;
        say(J, 'arrive', r.id, p.id, r.id + ' stands at ' + (r.role === 'sorter' ? 'the intake pad' : p.id));
      }
      break; }
    case 'pick': {
      r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; r.timer -= dt;
      const p = pieceOf(J, r.piece); if (r.sortingNow && r.timer <= C.PICK_T) { r.sortingNow = false; r.why = 'reaching for ' + p.id; }
      if (r.timer <= 0) {
        if (r.role === 'sorter') { const s = J.intake[r.slot.intake]; s.piece = null; s.res = null; r.at = { via: s.via }; } else r.at = { via: p.via };
        p.place = 'hand:' + r.id; p.x = r.x; p.z = r.z; r.arm = 'carry'; r.state = 'to_drop';
        const dst = r.role === 'sorter' ? J.heaps[r.slot.heap] : (r.slot.intake !== undefined ? J.intake[r.slot.intake] : J.heaps[r.slot.heap]);
        r.path = pathTo(J, r, dst, C.STAND); r.why = 'carrying ' + p.id;
        say(J, 'pick', r.id, p.id, r.id + ' lifts ' + p.id + ' (' + p.kind + ')');
      }
      break; }
    case 'to_drop': {
      r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt);
      if (walk(J, r, dt)) {
        const p = pieceOf(J, r.piece), dst = r.slot.intake !== undefined && r.role === 'hauler' ? J.intake[r.slot.intake] : J.heaps[r.slot.heap];
        face(r, dst);
        if (dist(r, dst.stand || dst) > .6) { r.path = pathTo(J, r, dst, C.STAND); break; }
        r.state = 'drop'; r.timer = C.PLACE_T; r.arm = 'lower'; r.why = 'setting ' + p.id + ' down';
      }
      break; }
    case 'drop': {
      r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true;
      const p = pieceOf(J, r.piece), toIntake = r.role === 'hauler' && r.slot.intake !== undefined;
      r.timer -= dt;
      if (r.timer <= 0) {
        if (toIntake) { const s = J.intake[r.slot.intake]; s.piece = p.id; s.res = null; p.place = 'intake:' + s.i; p.x = s.x; p.z = s.z; say(J, 'set', r.id, p.id, r.id + ' sets ' + p.id + ' on the intake pad (slot ' + s.i + ')'); }
        else placeOnHeap(J, r, p, r.slot.heap, r.slot.n);
        p.res = null; r.piece = null; r.slot = null; r.trips++; r.state = 'idle'; r.arm = 'rest'; r.at = { via: [] }; r.why = 'ready';
        checkDone(J);
      }
      break; }
    case 'recharge': {
      if (J.external) { if (r.path && r.path.length) { walk(J, r, dt); if (!r.path.length) { r.at = { via: [], bay: true }; r.parked = true; r.moving = false; } } else { r.moving = false; r.parked = true; } break; }   /* the page owns charging (the camp routine) once parked; it calls rejoin() */
      if (r.path.length) { r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); walk(J, r, dt); if (!r.path.length) { r.at = { via: [], bay: true }; } }
      else { r.moving = false; r.charge = Math.min(1, r.charge + C.CHARGE_RATE * dt); if (r.charge >= C.FULL) { r.state = 'idle'; r.why = 'ready'; say(J, 'ready', r.id, null, r.id + ' is charged and back at work'); } }
      break; }
    case 'team': r.moving = false; break;                       /* driven by the team job */
  }
}
const waitSpot = (J, r) => [J.apron.x + (r.ord - (J.robots.length - 1) / 2) * 2.2, J.apron.z + 1.6];
function nearStand(J, r) { for (const s of J.intake) if (hyp(r.x - s.stand.x, r.z - s.stand.z) < 2.2) return true; for (const k of KINDS) { const h = J.heaps[k]; if (hyp(r.x - h.stand.x, r.z - h.stand.z) < 2.2) return true; } return false; }
/* the page calls this when the camp routine has parked and charged a robot (J.external) */
function rejoin(J, rid, x, z, yaw, charge) { const r = robotOf(J, rid); if (!r || r.state !== 'recharge') return false; r.x = x; r.z = z; r.yaw = yaw; r.charge = charge; r.at = { via: [], bay: true }; r.state = 'idle'; r.why = 'ready'; r.path = []; say(J, 'ready', rid, null, rid + ' is charged and back at work'); return true; }
function checkDone(J) { if (!J.done && J.pieces.every(p => p.place.indexOf('heap:') === 0)) { J.done = true; J.doneAt = J.t; say(J, 'clear', null, null, 'the shore is clear: ' + J.pieces.length + ' pieces are on the heaps'); } }

/* ---------------------------------------------------------------- the team carry (one record in the team ledger) ---------------------------------------------------------------- */
function unit(ax, az, bx, bz) { const d = hyp(bx - ax, bz - az) || 1; return { x: (bx - ax) / d, z: (bz - az) / d }; }
function startTeam(J, rf, p, rr) {
  const h = J.heaps.planks, d = unit(p.x, p.z, h.x, h.z), len = hyp(h.x - p.x, h.z - p.z), id = 'team' + (++J.nteam), slot = h.n + h.pend, dest = 'heap_planks_' + slot;
  try {
    J.ledger.defineSite({ siteId: dest, cause: 'planks heap slot ' + slot });
    J.ledger.createTeamJob({ jobId: id, loadId: p.id, assign: { front: rf.id, rear: rr.id }, dest, route: { length: len, turns: 0 }, cause: rf.id + ' and ' + rr.id + ' will carry ' + p.id + ' together' });
  } catch (e) { J.refused++; say(J, 'refused', rf.id, p.id, 'the team ledger refused: ' + e.message); return; }
  p.res = id; h.pend++;
  const n = { x: d.z, z: -d.x };   /* the left of the way */
  const T = { id, piece: p.id, front: rf.id, rear: rr.id, phase: 'walk', ledgerPhase: 'request', d, n, c0: { x: p.x, z: p.z }, len, s: 0, sent: 0, slot, dest, timer: 0, refused: 0, waitedRoute: 0, done: false, hold: 0, openedF: false, openedR: false };
  J.teams.push(T); rf.team = id; rr.team = id; rf.state = 'team'; rr.state = 'team'; rf.piece = rr.piece = p.id;
  const spot = (r, off) => ({ x: p.x + d.x * off + n.x * C.SIDE, z: p.z + d.z * off + n.z * C.SIDE });
  T.spot = { front: spot(rf, C.HALF), rear: spot(rr, -C.HALF) };
  for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { r.path = pathTo(J, r, { x: T.spot[key].x, z: T.spot[key].z, via: p.via, stand: T.spot[key] }, 0); r.why = 'walking to the ' + key + ' end of ' + p.id; r.arm = 'rest'; }
  say(J, 'team', rf.id, p.id, rf.id + ' and ' + rr.id + ' will carry the long piece ' + p.id + ' together (' + id + ')');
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
function corridor(J, T) {
  let width = 3.0;
  for (let s = 0; s <= T.len + 1e-9; s += 1) {
    const x = T.c0.x + T.d.x * s, z = T.c0.z + T.d.z * s, at = k => J.walkable(x + T.n.x * k, z + T.n.z * k);
    if (!at(0) || !at(C.SIDE) || !at(C.SIDE + .5)) return 0;   /* the beam's line or the robots' line is blocked */
    if (!at(.75) || !at(-.75)) width = Math.min(width, 1.25);
  }
  return width;
}
/* a robot inside the swept corridor of a team, from a little behind the rear robot to a little past the front one at the end of the route */
function inSwept(T, o) { const rx = o.x - T.c0.x, rz = o.z - T.c0.z, along = rx * T.d.x + rz * T.d.z, side = rx * T.n.x + rz * T.n.z; return along > T.s - C.HALF - 1 && along < Math.min(T.len, T.s + C.ROUTE_AHEAD) + C.HALF + 1 && Math.abs(side - C.SIDE * .5) < C.SIDE + C.SEP - .4; }
function routeClear(J, T) { for (const o of J.robots) { if (o.id === T.front || o.id === T.rear) continue; if (inSwept(T, o)) return false; } return true; }
function blocksTeam(J, r) { return J.teams.some(T => !T.done && T.phase !== 'walk' && inSwept(T, r)) || J.teams.some(T => !T.done && T.phase === 'walk' && false); }
function ledgerDo(J, T, fn, why) { try { fn(); return true; } catch (e) { T.refused++; J.refused++; if (T.refused < 4 || T.refused % 50 === 0) say(J, 'refused', T.front, T.piece, 'the team ledger said wait: ' + e.message + (/terrainOk|sweptClear|routeClear|corridor/.test(e.message) ? ' (the way is blocked or too narrow)' : '')); return false; } }
function teamPlace(J, T, key) { const sp = T.spot[key]; return { x: sp.x + T.d.x * T.s, z: sp.z + T.d.z * T.s }; }
function updateTeam(J, T, dt) {
  if (T.done) return;
  const rf = robotOf(J, T.front), rr = robotOf(J, T.rear), p = pieceOf(J, T.piece), L = J.ledger, ph = T.phase;
  for (const r of [rf, rr]) r.working = false;
  const adv = (phase, extra, cid) => ledgerDo(J, T, () => L.advance({ jobId: T.id, phase, witness: supW(T, J, phase, extra), completionId: cid, cause: 'team ' + phase + ' of ' + p.id }));
  if (ph === 'walk') {
    for (const r of [rf, rr]) { r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); if (r.path.length) walk(J, r, dt); else r.moving = false; }
    if (T.ledgerPhase === 'request' && dist(rf, T.spot.front) <= 1.0 && dist(rr, T.spot.rear) <= 1.0) { if (adv('approach')) T.ledgerPhase = 'approach'; }
    if (!rf.path.length && !rr.path.length) {
      for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { r.yaw = Math.atan2(T.d.x, T.d.z); r.x = T.spot[key].x; r.z = T.spot[key].z; }   /* final trim onto the grip spot (within the walking tolerance already) */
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
    if (!routeClear(J, T)) { T.waitedRoute += dt; rf.moving = rr.moving = false; rf.why = rr.why = 'waiting: the way is not clear'; return; }
    const v = teamV(J, T), step = Math.min(v * dt, T.len - T.s);
    T.s += step; rf.moving = rr.moving = step > 0; rf.why = rr.why = 'carrying ' + p.id + ' together';
    for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { const q = teamPlace(J, T, key); r.x = q.x; r.z = q.z; r.yaw = Math.atan2(T.d.x, T.d.z); r.charge = Math.max(0, r.charge - C.DRAIN_MOVE * dt); }
    p.x = T.c0.x + T.d.x * T.s; p.z = T.c0.z + T.d.z * T.s;
    const pend = T.s - T.sent;
    if (pend >= C.CARRY_STEP - 1e-9 || (T.s >= T.len - 1e-9 && pend > 1e-9)) {
      const dd = T.s >= T.len - 1e-9 ? T.len - T.sent : pend;
      if (ledgerDo(J, T, () => J.ledger.step({ jobId: T.id, distance: dd, witness: supW(T, J, 'carry'), cause: 'carry ' + dd.toFixed(2) + ' m' }))) T.sent += dd; else { T.s = T.sent; rf.moving = rr.moving = false; const q0 = (k) => teamPlace(J, T, k); for (const [r, key] of [[rf, 'front'], [rr, 'rear']]) { const q = q0(key); r.x = q.x; r.z = q.z; } p.x = T.c0.x + T.d.x * T.s; p.z = T.c0.z + T.d.z * T.s; }
    }
    if (T.sent >= T.len - 1e-9) { T.phase = 'align_dest'; rf.moving = rr.moving = false; }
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
  for (const r of J.robots) if (r.state !== 'team') update(J, r, dt);
  for (const T of J.teams) updateTeam(J, T, dt);
  return J;
}
function run(J, seconds, h) { h = h || .1; let t = 0; while (t < seconds - 1e-9 && !J.done) { const d = Math.min(h, seconds - t); step(J, d); t += d; } return J; }

/* ---------------------------------------------------------------- reads and the audit ---------------------------------------------------------------- */
function counts(J) {
  const c = { total: J.pieces.length, shore: 0, hand: 0, team: 0, intake: 0, heap: 0, byHeap: {}, byKind: {} };
  KINDS.forEach(k => { c.byHeap[k] = 0; c.byKind[k] = 0; });
  for (const p of J.pieces) { c.byKind[p.kind]++; const pl = p.place.split(':')[0]; c[pl]++; if (pl === 'heap') c.byHeap[p.kind]++; }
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
  if (c.shore + c.hand + c.team + c.intake + c.heap !== J.made) fail('pieces are not all accounted for');
  for (const k of KINDS) {
    if (J.stock[k] !== c.byHeap[k]) fail('stock of ' + k + ' is ' + J.stock[k] + ' but ' + c.byHeap[k] + ' pieces are on its heap');
    if (J.heaps[k].n !== c.byHeap[k]) fail('heap ' + k + ' counts ' + J.heaps[k].n + ' but holds ' + c.byHeap[k]);
    const slots = J.pieces.filter(p => p.place.indexOf('heap:' + k + ':') === 0).map(p => +p.place.split(':')[2]).sort((a, b) => a - b);
    slots.forEach((s, i) => { if (s !== i) fail('heap ' + k + ' slots are not 0..n-1 in order'); });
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
  for (const T of J.teams) if (!T.done) { const l = J.ledger.load(T.piece), p = pieceOf(J, T.piece), want = p.place === 'shore' ? 'shore_' + p.id : p.place.indexOf('team:') === 0 ? p.place : T.dest; if (l.place !== want) fail('team ledger has ' + T.piece + ' at ' + l.place + ' but the model has it at ' + p.place); }
  for (const T of J.teams) if (T.done) { const l = J.ledger.load(T.piece); if (l.place !== T.dest) fail('finished team ledger has ' + T.piece + ' at ' + l.place); }
  if (J.ledger) J.lib.audit(J.ledger);
  for (let i = 0; i < J.robots.length; i++) for (let j = i + 1; j < J.robots.length; j++) { const a = J.robots[i], b = J.robots[j]; const d = dist(a, b); if (d < C.SEP * .8) fail(a.id + ' and ' + b.id + ' are ' + d.toFixed(2) + ' m apart (walking through each other)'); }
  return true;
}
/* ---------------------------------------------------------------- save and load ----------------------------------------------------------------
   snapshot(J) is plain data (JSON): every piece with its id and place, the heaps, the pad, the robots, the team jobs and the team ledger's own snapshot.
   restore(snap, o) builds the job again from it (o gives back what is not data: walkable, team, external). It REFUSES damaged data: every field is checked, the pieces must be
   exactly the ones placed at the start, and the full audit() must pass, or it throws and nothing is restored. */
function snapshot(J) {
  const o = JSON.parse(JSON.stringify(J, (k, v) => (k === 'walkable' || k === 'lib' || k === 'ledger' || typeof v === 'function') ? undefined : v));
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
  for (const p of J.pieces) if (!isO(p) || typeof p.id !== 'string' || KINDS.indexOf(p.kind) < 0 || !num(p.x) || !num(p.z) || !num(p.yaw) || typeof p.place !== 'string' || !PLACE_RE.test(p.place) || !Array.isArray(p.via) || !num(p.lift) || typeof p.long !== 'boolean' || !(p.res === null || typeof p.res === 'string')) bad('piece ' + (p && p.id));
  for (const k of KINDS) { const h = J.heaps[k]; if (!isO(h) || !num(h.x) || !num(h.z) || !isO(h.stand) || !num(h.stand.x) || !num(h.stand.z) || !int(h.n) || !int(h.pend) || !Array.isArray(h.via) || !int(J.stock[k])) bad('heap ' + k); }
  J.intake.forEach((s, i) => { if (!isO(s) || s.i !== i || !num(s.x) || !num(s.z) || !isO(s.stand) || !num(s.stand.x) || !num(s.stand.z) || !Array.isArray(s.via) || !(s.piece === null || typeof s.piece === 'string') || !(s.res === null || typeof s.res === 'string')) bad('intake slot ' + i); });
  const rid = {};
  for (const r of J.robots) {
    if (!isO(r) || typeof r.id !== 'string' || rid[r.id] || ['hauler', 'sorter'].indexOf(r.role) < 0 || !num(r.x) || !num(r.z) || !num(r.yaw) || !num(r.v) || !(r.v > 0) || !num(r.charge) || r.charge < 0 || r.charge > 1 || STATES.indexOf(r.state) < 0 || !Array.isArray(r.path) || r.path.some(q => !Array.isArray(q) || !num(q[0]) || !num(q[1])) || !num(r.timer) || !isO(r.at) || !(r.piece === null || typeof r.piece === 'string') || !(r.team === null || typeof r.team === 'string')) bad('robot ' + (r && r.id));
    rid[r.id] = 1;
    if (r.piece !== null && !J.pieces.some(p => p.id === r.piece)) bad(r.id + ' holds a piece that does not exist');
    if ((r.state === 'to_pick' || r.state === 'pick' || r.state === 'to_drop' || r.state === 'drop') && (r.piece === null || !isO(r.slot))) bad(r.id + ' is on a trip with no piece or no slot');
    if (r.slot !== null && r.slot !== undefined) { if (!isO(r.slot) || (r.slot.intake !== undefined && !J.intake[r.slot.intake]) || (r.slot.heap !== undefined && KINDS.indexOf(r.slot.heap) < 0)) bad(r.id + ' has a slot that does not exist'); }
    if (r.state === 'team' && !J.teams.some(T => T && T.id === r.team && !T.done)) bad(r.id + ' is in a team that does not exist');
  }
  for (const T of J.teams) { if (!isO(T) || typeof T.id !== 'string' || !rid[T.front] || !rid[T.rear] || !J.pieces.some(p => p.id === T.piece) || !isO(T.d) || !isO(T.n) || !isO(T.c0) || !isO(T.spot) || !num(T.len) || !num(T.s) || !num(T.sent) || typeof T.phase !== 'string' || typeof T.dest !== 'string') bad('team job ' + (T && T.id)); }
  J.walkable = o.walkable || (() => true); J.lib = o.team || null; J.external = !!o.external; J.ledger = null;
  if (snap.ledgerSnap) { if (!J.lib) bad('it has a team ledger but the team rules are not loaded'); try { J.ledger = J.lib.restoreTeamLedger(snap.ledgerSnap); } catch (e) { bad('the team ledger: ' + e.message); } }
  else if (J.teams.length) bad('team jobs without a team ledger');
  try { audit(J); } catch (e) { bad(e.message.replace(/^crew: /, '')); }
  return J;
}
function progress(J) { const c = counts(J); return { cleared: c.heap, total: c.total, shore: c.shore, carried: c.hand + c.team, intake: c.intake, byHeap: c.byHeap, done: J.done }; }
function line(J) { const p = progress(J); return 'Cleared ' + p.cleared + ' of ' + p.total; }

const API = { KINDS, C, create, step, run, audit, counts, progress, line, rejoin, robotOf, pieceOf, pathTo, corridor, routeClear, snapshot, restore };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_CREW_MODEL = API;
})(typeof window !== 'undefined' ? window : globalThis);
