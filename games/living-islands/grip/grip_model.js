/* THE GRIP LEDGER (The Gift, &crew=1&grip=1). See GRIP.md and AUDIT.md.
   Pure logic: no page, no 3D, no clock, no random. One piece, one place; one robot, one tool, at most one piece.
   Every physical fact (distance from hand to grip point, jaw contact, vacuum, clearance over the ground) comes in as an explicit
   measured number in a `witness`. A step is validated in full BEFORE anything changes; a refusal throws 'grip refused: <why>' and changes nothing.
   The log is gapless (n = 1, 2, 3 ...). snapshot() / restore() round-trip the whole ledger. audit() throws at the first thing that is wrong.

   Phases of one grip (a state each; advance(to) carries the witness that proves the step INTO that state):
     approach -> unfold -> reach -> seat -> lift -> carry -> lower -> release -> done
     approach  the robot walks up and turns its arm side to the piece
     unfold    the robot stands still, arm side to the piece: the arm unfolds from where it lies folded
     reach     the arm is unfolded and the grip point is inside the arm's reach; the open tool comes down onto it
     seat      the tool has closed on the piece with measured contact: from here the piece is in the tool's custody
     lift      the piece has left its support with the hand (measured rise, no slip)
     carry     the piece is clear of the ground by LIFT_CLEAR; the robot may walk
     lower     the piece is over its destination support and comes down
     release   the piece rests on the support (measured): custody goes back to the place; the tool opens
     done      the tool is open and the hand is clear

   TOOLS (shape follows the owner's atlas sheet 03; the numbers are this file's own. Anything marked PROPOSAL is not measured anywhere):
     grapple  timber: two jaw pairs on a bar, the centre of mass must lie between them
     pinch    rope: a padded two-jaw gripper that squeezes the coil's bundle at its rim
     suction  glass: four cups on a clean flat face, the centre of mass inside the four
     magnet   metal: a flat disc on a ferrous face */
(function (root) {
'use strict';
const KINDS = ['planks', 'rope', 'glass', 'metal'];
const PHASES = ['approach', 'unfold', 'reach', 'seat', 'lift', 'carry', 'lower', 'release', 'done'];
const TOOL_FOR = { planks: 'grapple', rope: 'pinch', glass: 'suction', metal: 'magnet' };
const C = {
  SOLO_MAX_LEN: 2.0,      /* m: a longer piece is a two-robot beam carry (the crew's team ledger) */
  HAND_TOL: .02,          /* m: tool contact point to the piece's grip point when the tool closes */
  ALIGN_TOL: .12,         /* rad: tool axis to the piece axis (grapple, suction, pinch) */
  UNFOLDED: .95,          /* fraction: the arm counts as unfolded from here (measured on the drawn arm) */
  YAW_TOL: .12,           /* rad: the robot's arm side faces the piece before the arm reaches */
  CONTACT: .004,          /* m: a jaw / cup / disc touches when its measured gap is within this */
  SLIP_TOL: .01,          /* m: the grip point may not move in the tool once seated */
  RISE_MIN: .01,          /* m: the piece has left its support */
  SETTLE: .2,             /* s: the closed tool holds still before it lifts */
  LIFT_CLEAR: .10,        /* m: clear of the ground before the robot walks */
  PLACE_TOL: .04,         /* m: horizontal error over the destination before lowering */
  REST_TOL: .01,          /* m: underside to support when it rests */
  HAND_CLEAR: .05,        /* m: the open tool has left the piece */
  GIVE_UP_TRIES: 3,       /* refused closes on one piece before the robot may give it up */
  COM_MARGIN: .03,        /* m: the centre of mass lies this far inside the jaw span / cup rectangle */
  G: 9.81
};
const TOOLS = {
  grapple: { kinds: ['planks'], maxMass: 40, span: .36, open: .34, closeT: .8, openT: .5, edge: .08 },             /* span: distance between the two jaw pairs along the timber. PROPOSAL: 40 kg from the atlas */
  pinch: { kinds: ['rope'], maxMass: 10, open: .30, squeezeMin: .01, crush: .6, closeT: .6, openT: .4 },          /* closes to the bundle's thickness less squeezeMin; never below crush x thickness */
  suction: { kinds: ['glass'], maxMass: 12, cups: 4, cupR: .035, dx: .10, dz: .07, vacMin: .6, closeT: .9, openT: .5 },   /* four cups at (+-dx, +-dz) from the head centre; vacMin is a fraction of full vacuum. PROPOSAL: there is no air model, the page ramps the number after contact */
  /* a robot's OWN claws (the crab has two). Not mounted: begin() is told to use them. PROPOSAL numbers */
  claws: { kinds: ['planks'], maxMass: 20, need: 2, level: .03, closeT: .6, openT: .4 },      /* two claws press on the two END faces of a timber and carry it level between them */
  claw: { kinds: ['rope'], maxMass: 10, need: 1, open: .20, squeezeMin: .01, crush: .6, closeT: .6, openT: .4 },   /* one claw: its pincer closes sideways on the coil's bundle */
  magnet: { kinds: ['metal'], maxMass: 40, force: 600, safety: 2, gapLoss: 40, closeT: .3, openT: .3 }             /* holding force in N at zero gap, loses gapLoss N per mm. PROPOSAL numbers */
};
/* the pieces the page draws today (physical.js:257, crew.js:135/138); mass is an estimate from the size (PROPOSAL) */
const SHAPES = {
  planks: { len: 1.4, wid: .2, th: .08, mass: 13.4 },
  beam: { len: 3.0, wid: .24, th: .12, mass: 52 },
  rope: { R: .2, tube: .07, mass: 6 },
  glass: { len: .36, wid: .28, th: .02, mass: 5, surface: 'clean' },
  metal: { r: .24, h: .44, mass: 12, ferrous: true }
};
const num = v => typeof v === 'number' && isFinite(v);
const ID = /^[A-Za-z0-9_:-]+$/;
const refuse = why => { const e = new Error('grip refused: ' + why); e.refused = true; throw e; };
const need = (ok, why) => { if (!ok) refuse(why); };
const f2 = v => (+v).toFixed(2), mm = v => (v * 1000).toFixed(0) + ' mm', cm = v => (v * 100).toFixed(0) + ' cm';

function create() { return { v: 1, n: 0, log: [], robots: {}, pieces: {}, grips: {}, gseq: 0 }; }
function say(L, type, robot, piece, phase, cause, t, extra) { L.n++; const e = Object.assign({ n: L.n, t: num(t) ? +t.toFixed(3) : null, type, robot, piece, phase, cause }, extra || {}); L.log.push(e); return e; }

function addRobot(L, o) {
  need(o && typeof o.id === 'string' && ID.test(o.id), 'a robot needs an id');
  need(!L.robots[o.id], 'robot ' + o.id + ' is already known');
  need(num(o.payload) && o.payload > 0, 'robot ' + o.id + ' needs a payload in kg');
  need(num(o.reachMin) && num(o.reachMax) && o.reachMin >= 0 && o.reachMax > o.reachMin, 'robot ' + o.id + ' needs a reach window in metres');
  need(o.claws === undefined || [0, 1, 2].includes(o.claws), 'robot ' + o.id + ': claws is 0, 1 or 2');
  L.robots[o.id] = { id: o.id, payload: o.payload, reachMin: o.reachMin, reachMax: o.reachMax, tool: null, grip: null, claws: o.claws || 0 };
  say(L, 'robot', o.id, null, null, 'robot ' + o.id + ' joins: payload ' + o.payload + ' kg, reach ' + f2(o.reachMin) + ' to ' + f2(o.reachMax) + ' m');
  return L.robots[o.id];
}
function addPiece(L, o) {
  need(o && typeof o.id === 'string' && ID.test(o.id), 'a piece needs an id');
  need(!L.pieces[o.id], 'piece ' + o.id + ' is already known');
  need(KINDS.includes(o.kind), 'piece ' + o.id + ' has no known kind');
  need(num(o.mass) && o.mass > 0, 'piece ' + o.id + ' needs a mass');
  need(typeof o.place === 'string' && /^rest:/.test(o.place) && ID.test(o.place), 'piece ' + o.id + ' needs a resting place');
  if (o.kind === 'planks' || o.kind === 'glass') need(num(o.len) && num(o.wid) && num(o.th) && o.len > 0 && o.wid > 0 && o.th > 0, 'piece ' + o.id + ' needs length, width and thickness');
  if (o.kind === 'rope') need(num(o.R) && num(o.tube) && o.R > o.tube && o.tube > 0, 'coil ' + o.id + ' needs a ring radius and a bundle radius');
  if (o.kind === 'metal') need(num(o.r) && num(o.h) && o.r > 0 && o.h > 0, 'drum ' + o.id + ' needs a radius and a height');
  if (o.place !== 'rest:shore') need(!Object.values(L.pieces).some(p => p.place === o.place), 'the place ' + o.place + ' already holds a piece');
  const p = { id: o.id, kind: o.kind, mass: o.mass, place: o.place, res: null, com: num(o.com) ? o.com : 0 };
  for (const k of ['len', 'wid', 'th', 'R', 'tube', 'r', 'h']) if (num(o[k])) p[k] = o[k];
  if (o.kind === 'metal') p.ferrous = o.ferrous === true;
  if (o.kind === 'glass') p.surface = o.surface === 'clean' ? 'clean' : String(o.surface || 'unknown');
  L.pieces[o.id] = p; say(L, 'piece', null, o.id, null, o.kind + ' piece ' + o.id + ' lies at ' + o.place.slice(5));
  return p;
}
const holdForce = gap => Math.max(0, TOOLS.magnet.force - TOOLS.magnet.gapLoss * Math.max(0, gap) * 1000);
/* the tool and the grip points for one piece on one robot. Pure: reads only. Throws a refusal that says why. */
function plan(p, r, own) {
  need(p && KINDS.includes(p.kind), 'not a known piece');
  const tool = own || TOOL_FOR[p.kind], T = TOOLS[tool];
  if (own) { need(T && T.need, own + ' is not a claw grip'); need(T.kinds.includes(p.kind), 'the ' + own + ' grip does not take ' + p.kind); need(r && (r.claws || 0) >= T.need, (r ? r.id : 'the robot') + ' has not the claws for it (' + T.need + ' needed)'); }
  if (num(p.len)) need(p.len <= C.SOLO_MAX_LEN, p.id + ' is too long for one robot (' + f2(p.len) + ' m, one robot takes ' + f2(C.SOLO_MAX_LEN) + ' m): it needs the two-robot beam carry');
  need(p.mass <= T.maxMass, p.id + ' is too heavy for the ' + tool + ' (' + p.mass + ' kg, it takes ' + T.maxMass + ' kg)');
  if (r) need(p.mass <= r.payload, p.id + ' is too heavy for ' + r.id + ' (' + p.mass + ' kg, payload ' + r.payload + ' kg)');
  if (tool === 'claws') return { tool, at: p.com, points: [{ along: -p.len / 2 }, { along: p.len / 2 }], close: p.len };
  if (tool === 'claw') { need(p.tube * 2 <= T.open - .02, p.id + ': the bundle is too thick for the open claw'); return { tool, at: p.R, points: [{ rim: p.R }], close: p.tube * 2 - T.squeezeMin }; }
  if (tool === 'grapple') {
    need(p.len >= T.span + 2 * T.edge, p.id + ' is too short for the two jaw pairs (' + f2(p.len) + ' m)');
    need(Math.abs(p.com) <= p.len / 2 - T.span / 2 - T.edge, p.id + ': its centre of mass is too near an end for both jaw pairs to straddle it');
    need(p.wid <= T.open - .02, p.id + ' is too wide for the open jaws (' + f2(p.wid) + ' m)');
    return { tool, at: p.com, points: [{ along: p.com - T.span / 2 }, { along: p.com + T.span / 2 }], close: p.wid };
  }
  if (tool === 'pinch') {
    need(2 * p.tube <= T.open - .02, p.id + ': the bundle is too thick for the open gripper');
    return { tool, at: p.R, points: [{ rim: p.R }], close: 2 * p.tube - T.squeezeMin };
  }
  if (tool === 'suction') {
    need(p.surface === 'clean', p.id + ': the glass is ' + p.surface + ', the cups only seal on a clean smooth face');
    need(p.len / 2 >= T.dx + T.cupR && p.wid / 2 >= T.dz + T.cupR, p.id + ' is too small for the four cups');
    need(Math.abs(p.com) <= T.dx - C.COM_MARGIN, p.id + ': its centre of mass is outside the four cups');
    const pts = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push({ u: sx * T.dx, v: sz * T.dz });
    return { tool, at: 0, points: pts, close: 0 };
  }
  need(p.ferrous === true, p.id + ' is not iron or steel: the magnet does not hold it (use a gripper)');
  need(holdForce(0) >= p.mass * C.G * T.safety, p.id + ' is too heavy for the magnet with a safety factor of ' + T.safety);
  return { tool, at: 0, points: [{ top: true }], close: 0 };
}

function mount(L, rid, tool, t) {
  const r = L.robots[rid]; need(r, 'no robot ' + rid); need(TOOLS[tool], 'no tool called ' + tool);
  need(!r.grip, rid + ' is holding a piece: it cannot change its tool head now');
  need(r.tool !== tool, rid + ' already carries the ' + tool);
  r.tool = tool; say(L, 'mount', rid, null, null, rid + ' locks the ' + tool + ' head on its wrist coupler', t); return true;
}
/* the page measures the arm again when the robot's drawn size changes (display scale): only with an empty hand */
function setReach(L, rid, lo, hi, t) {
  const r = L.robots[rid]; need(r, 'no robot ' + rid);
  need(num(lo) && num(hi) && lo >= 0 && hi > lo, 'robot ' + rid + ' needs a reach window in metres');
  need(!r.grip, rid + ' is holding a piece: its reach cannot be measured again now');
  r.reachMin = lo; r.reachMax = hi; say(L, 'robot', rid, null, null, rid + ' arm measured again: reach ' + f2(lo) + ' to ' + f2(hi) + ' m', t); return true;
}
function begin(L, o) {
  const r = L.robots[o && o.robot], p = L.pieces[o && o.piece]; need(r, 'no robot ' + (o && o.robot)); need(p, 'no piece ' + (o && o.piece));
  need(num(o.t), 'begin needs the time');
  need(!r.grip, r.id + ' already has a grip in hand');
  need(!p.res, p.id + ' is already taken by ' + p.res);
  need(/^rest:/.test(p.place), p.id + ' is not lying anywhere a robot can take it from (' + p.place + ')');
  const pl = plan(p, r, o.tool);
  need(!(p.barred || []).some(b => b.robot === r.id && b.tool === pl.tool), r.id + ' gave ' + p.id + ' up with the ' + pl.tool + ': it is for another tool or robot');
  if (!o.tool) need(r.tool === pl.tool, r.id + ' carries the ' + (r.tool || 'bare coupler') + ', ' + p.kind + ' needs the ' + pl.tool);
  const id = 'g' + (L.gseq + 1);
  L.gseq++; L.grips[id] = { id, robot: r.id, piece: p.id, tool: pl.tool, phase: 'approach', since: o.t, from: p.place, dest: null, plan: pl, w: {} };
  r.grip = id; p.res = r.id;
  say(L, 'phase', r.id, p.id, 'approach', r.id + ' goes for ' + p.id + ' (' + p.kind + ') with the ' + pl.tool, o.t, { grip: id });
  return id;
}
/* the witness checks for the step INTO each phase. Each returns the cause line; throws a refusal. Reads only. */
const CHECK = {
  unfold(L, g, r, p, w) {
    need(w.still === true, 'the robot is still moving: the arm stays folded');
    need(typeof w.yawErr === 'number' && Math.abs(w.yawErr) <= C.YAW_TOL, 'the robot has not turned its arm side to the piece');
    return r.id + ' stands still with its arm side to ' + p.id + ': the arm unfolds';
  },
  reach(L, g, r, p, w) {
    need(num(w.standDist), 'no measured distance from the arm to the grip point');
    need(w.standDist <= r.reachMax, 'the grip point is out of reach (' + f2(w.standDist) + ' m, the arm reaches ' + f2(r.reachMax) + ' m)');
    need(w.standDist >= r.reachMin, 'the grip point is too close under the robot (' + f2(w.standDist) + ' m, the arm needs ' + f2(r.reachMin) + ' m)');
    need(num(w.yawErr) && Math.abs(w.yawErr) <= C.YAW_TOL, 'the robot has not turned its arm side to the piece');
    need(num(w.unfolded) && w.unfolded >= C.UNFOLDED, 'the arm is not unfolded yet');
    return 'the grip point is ' + f2(w.standDist) + ' m from the shoulder, inside the reach of ' + f2(r.reachMin) + ' to ' + f2(r.reachMax) + ' m';
  },
  seat(L, g, r, p, w, t) {
    const T = TOOLS[g.tool];
    need(num(w.handDist) && w.handDist <= C.HAND_TOL, 'the tool is not on the grip point (' + (num(w.handDist) ? mm(w.handDist) : 'not measured') + ' away, ' + mm(C.HAND_TOL) + ' allowed)');
    need(t - g.since >= T.closeT - 1e-9, 'the ' + g.tool + ' has not had time to close (' + f2(t - g.since) + ' s of ' + f2(T.closeT) + ' s)');
    if (g.tool !== 'magnet') need(num(w.alignErr) && Math.abs(w.alignErr) <= C.ALIGN_TOL, 'the tool is not lined up with the piece');
    if (g.tool === 'claws') {
      const j = w.jaws; need(Array.isArray(j) && 2 === j.length && j.every(q => q && num(q.gap) && num(q.along)), 'both claws must be measured');
      need(j.every(q => Math.abs(q.gap) <= C.CONTACT), 'a claw is not pressing on the end of the timber (' + mm(Math.max(Math.abs(j[0].gap), Math.abs(j[1].gap))) + ' off)');
      need(j[0].along * j[1].along < 0 && j.every(q => Math.abs(Math.abs(q.along) - p.len / 2) <= C.CONTACT + 1e-9), 'the claws are not on the two ends of the timber');
      const lo = Math.min(j[0].along, j[1].along), hi = Math.max(j[0].along, j[1].along);
      need(p.com >= lo + C.COM_MARGIN && p.com <= hi - C.COM_MARGIN, 'the centre of mass is not between the two claws');
      need(num(w.level) && Math.abs(w.level) <= T.level, 'the two claws are not level: the timber would slide out');
      return 'both claws press on the ends of the timber, ' + f2(hi - lo) + ' m apart and level within ' + mm(Math.abs(w.level));
    }
    if (g.tool === 'grapple') {
      const j = w.jaws; need(Array.isArray(j) && j.length === 2 && j.every(q => q && num(q.along) && num(q.gap)), 'two jaw pairs must be measured');
      need(j.every(q => Math.abs(q.along) <= p.len / 2 - T.edge / 2), 'a jaw pair is off the end of the timber');
      need(j.every(q => q.gap <= C.CONTACT), 'a jaw pair is not touching the timber (' + mm(Math.max(j[0].gap, j[1].gap)) + ' open)');
      const lo = Math.min(j[0].along, j[1].along), hi = Math.max(j[0].along, j[1].along);
      need(lo + C.COM_MARGIN <= p.com && p.com <= hi - C.COM_MARGIN, 'the centre of mass is not between the two jaw pairs: the timber would tip out');
      return 'both jaw pairs touch the timber ' + f2(hi - lo) + ' m apart, the centre of mass is between them';
    }
    if (g.tool === 'pinch' || g.tool === 'claw') {
      need(num(w.padGap), 'the gripper opening must be measured');
      need(w.padGap <= 2 * p.tube - T.squeezeMin + 1e-9, 'the pads are not squeezing the rope (' + mm(w.padGap) + ' open on a ' + mm(2 * p.tube) + ' bundle)');
      need(w.padGap >= 2 * p.tube * T.crush, 'the pads are crushing the rope');
      return 'the padded jaws squeeze the bundle to ' + mm(w.padGap) + ' (it is ' + mm(2 * p.tube) + ' thick)';
    }
    if (g.tool === 'suction') {
      const c = w.cups; need(Array.isArray(c) && c.length === T.cups && c.every(q => q && num(q.u) && num(q.v) && num(q.gap) && num(q.vac)), 'four cups must be measured');
      need(c.every(q => Math.abs(q.u) <= p.len / 2 - T.cupR && Math.abs(q.v) <= p.wid / 2 - T.cupR), 'a cup is over the edge of the pane');
      need(c.every(q => q.gap <= C.CONTACT), 'a cup is not on the glass');
      need(c.every(q => q.vac >= T.vacMin), 'a cup has not sealed (vacuum ' + f2(Math.min.apply(null, c.map(q => q.vac))) + ' of ' + f2(T.vacMin) + ')');
      const us = c.map(q => q.u), vs = c.map(q => q.v);
      need(Math.min.apply(null, us) + C.COM_MARGIN <= p.com && p.com <= Math.max.apply(null, us) - C.COM_MARGIN && Math.min.apply(null, vs) < 0 && Math.max.apply(null, vs) > 0, 'the centre of mass is not inside the four cups');
      return 'four cups sealed on the pane (lowest vacuum ' + f2(Math.min.apply(null, c.map(q => q.vac))) + '), the centre of mass is inside them';
    }
    need(w.on === true, 'the magnet is not switched on');
    need(num(w.faceGap) && w.faceGap <= C.CONTACT, 'the magnet disc is not on the metal (' + (num(w.faceGap) ? mm(w.faceGap) : 'not measured') + ' off)');
    need(holdForce(w.faceGap) >= p.mass * C.G * T.safety, 'the magnet does not hold ' + p.mass + ' kg with a safety factor of ' + T.safety);
    return 'the magnet disc is on the drum top (' + mm(w.faceGap) + ' gap), holding ' + holdForce(w.faceGap).toFixed(0) + ' N for a ' + (p.mass * C.G).toFixed(0) + ' N load';
  },
  lift(L, g, r, p, w, t) {
    need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece is slipping in the tool (' + (num(w.slip) ? mm(w.slip) : 'not measured') + ')');
    need(num(w.rise) && w.rise >= C.RISE_MIN, 'the piece has not left its support');
    need(t - g.since >= C.SETTLE - 1e-9, 'the grip has not settled');
    return 'the piece leaves the ground with the hand (risen ' + mm(w.rise) + ', slip ' + mm(w.slip) + ')';
  },
  carry(L, g, r, p, w) {
    need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece is slipping in the tool (' + (num(w.slip) ? mm(w.slip) : 'not measured') + ')');
    need(num(w.clear) && w.clear >= C.LIFT_CLEAR, 'the piece is not clear of the ground (' + (num(w.clear) ? cm(w.clear) : 'not measured') + ' of ' + cm(C.LIFT_CLEAR) + ')');
    return 'the piece is ' + cm(w.clear) + ' clear of the ground: the robot may walk';
  },
  lower(L, g, r, p, w) {
    need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece is slipping in the tool');
    need(typeof w.dest === 'string' && /^rest:/.test(w.dest) && ID.test(w.dest), 'no destination place named');
    need(w.dest === 'rest:shore' || !Object.values(L.pieces).some(q => q.place === w.dest), 'the place ' + String(w.dest).slice(5) + ' already holds a piece');
    need(num(w.horiz) && w.horiz <= C.PLACE_TOL, 'the piece is not over its place (' + (num(w.horiz) ? cm(w.horiz) : 'not measured') + ' off)');
    return 'the piece is over ' + w.dest.slice(5) + ' (' + mm(w.horiz) + ' off its mark) and comes down';
  },
  release(L, g, r, p, w) {
    need(num(w.bottomGap) && Math.abs(w.bottomGap) <= C.REST_TOL, 'the piece is not resting on its support yet (' + (num(w.bottomGap) ? mm(w.bottomGap) : 'not measured') + ' above it)');
    need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece slipped in the tool on the way down');
    return 'the underside rests on ' + g.dest.slice(5) + ' (' + mm(Math.abs(w.bottomGap)) + '): the tool lets go';
  },
  done(L, g, r, p, w, t) {
    const T = TOOLS[g.tool];
    need(t - g.since >= T.openT - 1e-9, 'the ' + g.tool + ' has not had time to open');
    need(w.open === true, 'the tool is still closed on the piece');
    need(num(w.handClear) && w.handClear >= C.HAND_CLEAR, 'the hand has not left the piece');
    need(num(w.moved) && w.moved <= C.SLIP_TOL, 'the piece moved when the tool let go (' + (num(w.moved) ? mm(w.moved) : 'not measured') + ')');
    return 'the ' + g.tool + ' is open and ' + cm(w.handClear) + ' clear; the piece stayed where it was set';
  }
};
function advance(L, gid, to, w, t) {
  const g = L.grips[gid]; need(g, 'no grip ' + gid); w = w || {};
  const r = L.robots[g.robot], p = L.pieces[g.piece];
  need(num(t) && t >= g.since - 1e-9, 'time must not run backwards');
  const i = PHASES.indexOf(g.phase); need(PHASES[i + 1] === to, 'the step after ' + g.phase + ' is ' + (PHASES[i + 1] || 'nothing') + ', not ' + to);
  const cause = CHECK[to](L, g, r, p, w, t);                 /* every check passes before anything below changes */
  const snap = {}; for (const k of Object.keys(w)) snap[k] = w[k] && typeof w[k] === 'object' ? JSON.parse(JSON.stringify(w[k])) : w[k];
  g.phase = to; g.since = t; g.w[to] = snap;
  if (to === 'seat') p.place = 'tool:' + r.id;
  if (to === 'lower') g.dest = w.dest;
  if (to === 'release') p.place = g.dest;
  if (to === 'done') { r.grip = null; p.res = null; }
  say(L, 'phase', r.id, p.id, to, cause, t, { grip: gid });
  return cause;
}
/* GIVE UP: a robot that could not close on a piece after GIVE_UP_TRIES tries lets it be. Only before the piece is in the tool (a held piece must be set down through lower and release).
   The tool must be measured open and clear of the piece, and the piece must lie exactly where it lay. The piece stays at its resting place, is free again, and is barred for this robot with this tool. */
function giveUp(L, gid, w, t) {
  const g = L.grips[gid]; need(!!g, 'no grip ' + gid); w = w || {};
  const r = L.robots[g.robot], p = L.pieces[g.piece];
  need(num(t) && g.since - 1e-9 <= t, 'time must not run backwards');
  need(['approach', 'unfold', 'reach'].includes(g.phase), 'a grip in phase ' + g.phase + ' cannot be given up: the piece is in the tool or the grip is over');
  need(Number.isInteger(w.tries) && w.tries >= C.GIVE_UP_TRIES, 'not tried often enough to give up (' + (Number.isInteger(w.tries) ? w.tries : 'no count') + ' of ' + C.GIVE_UP_TRIES + ')');
  need(w.open === true, 'the tool is still shut on the piece');
  need(num(w.handClear) && C.HAND_CLEAR <= w.handClear, 'the tool has not backed off the piece');
  need(num(w.moved) && C.SLIP_TOL >= w.moved, 'the piece was moved by the tries (' + (num(w.moved) ? mm(w.moved) : 'not measured') + ')');
  need(typeof w.why === 'string' && w.why.length > 0, 'giving up needs the reason of the last refusal');
  need(/^rest:/.test(p.place), p.id + ' is not lying at rest');
  const cause = r.id + ' gives ' + p.id + ' up after ' + w.tries + ' tries with the ' + g.tool + ' (' + w.why + '): it stays at ' + p.place.slice(5) + ' for another tool or robot';
  g.w.gaveup = JSON.parse(JSON.stringify(w)); g.phase = 'gaveup'; g.since = t; r.grip = null; p.res = null; (p.barred = p.barred || []).push({ robot: r.id, tool: g.tool, grip: gid });
  say(L, 'phase', r.id, p.id, 'gaveup', cause, t, { grip: gid });
  return cause;
}
const NEXT = ph => PHASES[PHASES.indexOf(ph) + 1] || null;
/* LEAVE: a robot that has only walked toward a piece (phase 'approach': its tool has not come off its back, nothing was touched) may be called off it: its charge is low, the crew shelters, the way is cut,
   or the ground map has no place for its body there. The piece lies where it lay, free for anyone, this robot included: nobody is barred. Only in 'approach'; later a grip ends by 'done' or by giveUp. */
function leave(L, gid, why, t) {
  const g = L.grips[gid]; need(!!g, 'no grip ' + gid); const r = L.robots[g.robot], p = L.pieces[g.piece];
  need(num(t) && g.since - 1e-9 <= t, 'time must not run backwards when a piece is left');
  need(g.phase === 'approach', 'a grip in phase ' + g.phase + ' cannot be left: the tool is out or the grip is over');
  need(typeof why === 'string' && why.length > 0, 'leaving a piece needs a reason');
  need(/^rest:/.test(p.place), p.id + ' is not lying at rest');
  const cause = r.id + ' leaves ' + p.id + ' before its tool was out (' + why + '): it stays at ' + p.place.slice(5);
  g.w.left = { why }; g.phase = 'left'; g.since = t; r.grip = null; p.res = null;
  say(L, 'phase', r.id, p.id, 'left', cause, t, { grip: gid });
  return cause;
}
const gripOf = (L, rid) => { const r = L.robots[rid]; return r && r.grip ? L.grips[r.grip] : null; };
function counts(L) { const c = { total: 0, rest: 0, tool: 0, byKind: {}, gaveUp: Object.values(L.grips).filter(g => g.phase === 'gaveup').length, barred: Object.values(L.pieces).filter(p => p.barred && p.barred.length).map(p => p.id) }; KINDS.forEach(k => { c.byKind[k] = 0; }); for (const p of Object.values(L.pieces)) { c.total++; c.byKind[p.kind]++; if (/^tool:/.test(p.place)) c.tool++; else c.rest++; } return c; }

function snapshot(L) { return JSON.stringify(L); }
const bad = m => { throw new Error('grip audit: ' + m); };
function audit(L) {
  if (L.log.length !== L.n) bad('the log has ' + L.log.length + ' lines but the counter says ' + L.n);
  L.log.forEach((e, i) => { if (e.n !== i + 1) bad('the log has a gap at line ' + (i + 1)); });
  const held = {}, places = {};
  for (const p of Object.values(L.pieces)) {
    if (typeof p.place !== 'string' || !/^(rest|tool):/.test(p.place)) bad(p.id + ' is nowhere');
    if (/^tool:/.test(p.place)) { const rid = p.place.slice(5), r = L.robots[rid]; if (!r) bad(p.id + ' is in the tool of an unknown robot'); if (held[rid]) bad(rid + ' holds two pieces'); held[rid] = p.id; const g = r.grip && L.grips[r.grip]; if (!g || g.piece !== p.id || !['seat', 'lift', 'carry', 'lower'].includes(g.phase)) bad(p.id + ' is in the tool of ' + rid + ' with no grip that holds it'); }
    else if (p.place !== 'rest:shore') { if (places[p.place]) bad('two pieces lie at ' + p.place); places[p.place] = p.id; }
    for (const b of p.barred || []) { const g = L.grips[b.grip]; if (!g || g.phase !== 'gaveup' || g.robot !== b.robot || g.tool !== b.tool || g.piece !== p.id) bad(p.id + ' is barred with no given-up grip behind it'); }
    if (p.res) { const r = L.robots[p.res]; if (!r || !r.grip || L.grips[r.grip].piece !== p.id) bad(p.id + ' is reserved by nobody'); }
  }
  for (const r of Object.values(L.robots)) {
    if (!r.grip) continue;
    const g = L.grips[r.grip]; if (!g || g.robot !== r.id || g.phase === 'done' || g.phase === 'gaveup' || g.phase === 'left') bad(r.id + ' points at a grip that is not its own open grip');
    if (TOOLS[g.tool].need ? (r.claws || 0) < TOOLS[g.tool].need : g.tool !== r.tool) bad(r.id + ' grips with a tool it does not carry');
    const p = L.pieces[g.piece]; if (!p || p.res !== r.id) bad(r.id + ' grips a piece that is not reserved for it');
    const inTool = ['seat', 'lift', 'carry', 'lower'].includes(g.phase); if (inTool !== (p.place === 'tool:' + r.id)) bad(g.piece + ' is at ' + p.place + ' in phase ' + g.phase);
  }
  for (const g of Object.values(L.grips)) { if (!PHASES.includes(g.phase) && g.phase !== 'gaveup' && g.phase !== 'left') bad('grip ' + g.id + ' has no phase'); if (g.phase === 'gaveup' && !(L.pieces[g.piece].barred || []).some(b => b.grip === g.id)) bad('grip ' + g.id + ' was given up but its piece is not barred for it'); if (g.phase !== 'done' && g.phase !== 'gaveup' && g.phase !== 'left' && L.robots[g.robot].grip !== g.id) bad('grip ' + g.id + ' is open but its robot does not hold it'); }
  if (Object.keys(L.grips).length !== L.gseq) bad('a grip record is missing');
  return true;
}
function restore(s) { const L = JSON.parse(s); if (!L || L.v !== 1 || !Array.isArray(L.log)) throw new Error('grip: not a grip ledger'); audit(L); return L; }
const API = { KINDS, PHASES, TOOL_FOR, TOOLS, SHAPES, C, create, addRobot, addPiece, plan, mount, setReach, begin, advance, giveUp, leave, NEXT, gripOf, counts, holdForce, snapshot, restore, audit };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_GRIP_MODEL = API;
})(typeof window !== 'undefined' ? window : globalThis);
