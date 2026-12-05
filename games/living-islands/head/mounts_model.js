/* MODULAR MOUNTS AND THE FIRST TWO UPGRADE PARTS, the pure model (no THREE, no page: runs under node, tests in head/tests/test_mounts.js).
   Owner, 5 December 12:20 to 12:30 (GIFT_MASTER_PLAN.md, "heads and eyes follow nature"):
     every robot has eyes as standard (its ORIGINAL head, fixed, untouched). Robots are modular: each has MOUNTS (sockets) of a named size, two sizes for now (small, large).
     Any part of a size fits any mount of that size. Moving parts are OPTIONAL upgrades: nothing moving is there until a part is fitted.
   WHAT IS HERE
     MOUNTS   per robot kind: id, size, where the page finds the place on the real model (a node of the rig, an offset, or the top surface of a node).
     PARTS    the catalogue entries (id, name, mount size, joints with limits, PROPOSAL price, one line of catalogue text). Exported for a later job; nothing here orders or pays.
     FIT      fit(state, robot, mount, part): the size must match and the mount must be free. unfit() frees it. fromFlag('neck,stalks') is the page's stand-in for the catalogue.
     NECK ARM (roller, small mount where the head sits): base swivel, lean joint, elbow, telescopic section, wrist (nod, turn, tilt). The robot's own head rides on the wrist.
     EYE STALK (crab, one per small shell mount): a straight pop-up stalk with one round eye: extend, swivel, nod. Each stalk is its own rig with its own springs, delays and idle clock.
   MOTION   the spring and the acts are version 1's (head/head_model.js: spring(), rng(), the manners lively / calm / heavy / pop). A rig is a set of named joints; each joint is a damped spring toward
            its goal with a hard limit and a speed limit, and its own quickness, so the joints do not arrive together: the base swings, the lean follows, the wrist is quickest (like the boom).
            An ACT is a list of timed steps of joint goals. The neck's wrist is solved every step so the FACE keeps its line while the arm moves under it.
   FRAMES   a body B = { x, y, z, yaw, k, mount: [lx, ly, lz] }: where the robot stands, its heading, its drawn scale, and the mount in the robot's own units (x right, y up, z forward).
            Angles: lean and elbow are measured from straight up toward the swivel's forward; phi = lean + elbow + wrist is the head's nod (0 = level, positive = down). */
(function (root) {
'use strict';
const H1 = root.LI_HEAD_MODEL || (typeof require !== 'undefined' ? require('./head_model.js') : null);
const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = H1.wrap, spring = H1.spring, rng = H1.rng, SPRING = H1.C.SPRING;
const SIZES = ['small', 'large'];

/* ---------------- the mounts ---------------- */
/* source: how the page finds the place on the real model. node = a named node of the rig; offset = added in the node's parent's units; top = stand on the top surface of that node at [x, z] of the robot's frame.
   carries: what already sits there on the standard robot and rides on a fitted part (the roller's own head). The large mounts are where the tool boom stands (grip_view.js); no part here uses them yet. */
const MOUNTS = {
  roller: [
    { id: 'head', size: 'small', name: 'Head socket', source: { node: 'head', offset: [0, -.03, 0] }, carries: 'head' },
    { id: 'deck', size: 'large', name: 'Tool deck', source: { node: 'arm_base', offset: [0, 0, 0] } }],
  crab: [
    { id: 'shell_l', size: 'small', name: 'Left shell socket', source: { node: 'shell_l', top: [.2, .1] } },
    { id: 'shell_r', size: 'small', name: 'Right shell socket', source: { node: 'shell_r', top: [-.2, .1] } },
    { id: 'deck', size: 'large', name: 'Tool deck', source: { node: 'arm_base', offset: [0, 0, 0] } }]
};
const mountsOf = kind => (MOUNTS[kind] || []).slice();
const mountOf = (kind, id) => (MOUNTS[kind] || []).find(m => m.id === id) || null;

/* ---------------- the parts (catalogue entries; prices are PROPOSALS in delivery credit, the same money as the battery kit at 180) ---------------- */
/* a joint: [hard min, hard max, goal min, goal max, speed limit per second, quickness (times the manner's frequency), rest] */
const NECK_J = {
  sw:    [-2.6, 2.6, -2.4, 2.4, 5, .75, 0],          /* base swivel */
  lean:  [-1.5, 1.05, -1.4, .95, 4, .8, -1.35],      /* lean joint: the first link, from straight up; at rest it lies back */
  elbow: [0, 3.0, .1, 2.9, 6, 1, 2.85],              /* the second link against the first; at rest folded forward over it */
  ext:   [0, 1, 0, .92, 3, .9, 0],                   /* telescopic section, 0 = in */
  wrist: [-2.4, 1.3, -2.25, 1.15, 7, 1.4, -1.5],     /* the nod */
  turn:  [-1.1, 1.1, -.95, .95, 8, 1.6, 0],          /* the head turns on the wrist */
  roll:  [-.6, .6, -.5, .5, 6, 1.3, 0]               /* the puzzled tilt */
};
const STALK_J = {
  ext:  [0, 1, 0, .92, 3.2, 1, 0],                   /* the stalk, 0 = down in its socket */
  sw:   [-2.9, 2.9, -2.7, 2.7, 7, 1.1, 0],           /* the stalk turns */
  tilt: [-.8, .8, -.7, .7, 6, 1.5, 0]                /* the eye nods (negative = down) */
};
const PARTS = {
  neck_arm: { id: 'neck_arm', name: 'Neck arm', size: 'small', kind: 'neck', price: 160, proposal: true, text: 'A folding neck. The head can peer, crane and look down.', joints: NECK_J,
    geo: { L1: .26, L2: .26, TRAVEL: .3, SEAT: .08 } },   /* link lengths, telescopic travel and the head's seat over the wrist pin, in the robot's own units */
  eye_stalk: { id: 'eye_stalk', name: 'Eye stalk', size: 'small', kind: 'stalk', price: 60, proposal: true, text: 'A pop-up stalk with one round eye. Fit two.', joints: STALK_J,
    geo: { TRAVEL: .3, SEAT: .035 } }
};
const partsList = () => Object.keys(PARTS).map(k => { const p = PARTS[k]; return { id: p.id, name: p.name, size: p.size, price: p.price, proposal: true, text: p.text, joints: Object.keys(p.joints).map(j => ({ id: j, min: p.joints[j][0], max: p.joints[j][1] })) }; });

/* ---------------- the fit rule ---------------- */
/* state: { [robotId]: { kind, fitted: { [mountId]: partId } } } . Returns { ok: true } or { ok: false, why } and changes the state only on ok. */
function fitState() { return {}; }
function addRobot(S, id, kind) { if (!S[id]) S[id] = { kind, fitted: {} }; return S; }
function canFit(S, id, mountId, partId) {
  const r = S[id]; if (!r) return { ok: false, why: 'unknown_robot' };
  const m = mountOf(r.kind, mountId); if (!m) return { ok: false, why: 'unknown_mount' };
  const p = PARTS[partId]; if (!p) return { ok: false, why: 'unknown_part' };
  if (SIZES.indexOf(m.size) < 0 || p.size !== m.size) return { ok: false, why: 'wrong_size' };
  if (r.fitted[mountId]) return { ok: false, why: 'mount_taken' };
  return { ok: true };
}
function fit(S, id, mountId, partId) { const c = canFit(S, id, mountId, partId); if (c.ok) S[id].fitted[mountId] = partId; return c; }
function unfit(S, id, mountId) { const r = S[id]; if (!r || !r.fitted[mountId]) return { ok: false, why: 'nothing_fitted' }; const part = r.fitted[mountId]; delete r.fitted[mountId]; return { ok: true, part }; }
const fittedOf = (S, id) => S[id] ? Object.keys(S[id].fitted).map(m => ({ mount: m, part: S[id].fitted[m] })) : [];
/* the page's flag (&fit=neck,stalks) as a list of fits by robot kind; unknown words are ignored; nothing = nothing fitted */
function fromFlag(s) {
  const w = String(s || '').split(',').map(x => x.trim()).filter(Boolean), out = [];
  if (w.indexOf('neck') >= 0) out.push({ kind: 'roller', mount: 'head', part: 'neck_arm' });
  if (w.indexOf('stalks') >= 0) { out.push({ kind: 'crab', mount: 'shell_l', part: 'eye_stalk' }); out.push({ kind: 'crab', mount: 'shell_r', part: 'eye_stalk' }); }
  return out;
}

/* ---------------- a rig: named joints on springs, an act, a mood ---------------- */
const C = { LOW: H1.C.LOW, FULL: H1.C.FULL, IDLE_MIN: 6, IDLE_MAX: 13, NECK_TURN_AIM: 1.2 };
function rigOf(kind, table, o) {
  o = o || {}; const j = {}; for (const k in table) j[k] = { x: table[k][6], v: 0, g: table[k][6] };
  const rnd = rng((o.seed || 7) * 2654435761); for (let i = 0; i < 6; i++) rnd();   /* a small seed starts the generator near zero: run it in */
  return { kind, table, j, act: null, ai: 0, at: 0, t: 0, mood: 'rest', manner: 'calm', target: null, gY: 0, gP: 0, charge: 1, low: false, side: o.side || 0, delay: o.delay || 0,
    idleAt: C.IDLE_MIN + rnd() * (C.IDLE_MAX - C.IDLE_MIN) * .6, rnd, acts: 0, glances: 0, log: [] };
}
const createNeck = o => rigOf('neck', NECK_J, o);
/* a stalk: side -1 = the robot's right, +1 = its left (it decides which way it looks first). Its own seed and a small delay make two stalks move differently on the same order. */
const createStalk = o => { o = o || {}; const side = o.side || 1; return rigOf('stalk', STALK_J, { side, seed: o.seed || (side > 0 ? 23 : 41), delay: o.delay === undefined ? (side > 0 ? 0 : .18) : o.delay }); };
const pt = p => p ? { x: +p.x, y: +p.y || 0, z: +p.z } : null;
function start(R, mood, target, steps) {
  if (R.low && mood !== 'droop' && mood !== 'pop') steps = steps.map(s => Object.assign({}, s, R.kind === 'neck' ? { lean: -1.2, elbow: 2.6, ext: 0 } : { ext: Math.min(s.ext === undefined ? 1 : s.ext, .2) }, { manner: 'heavy' }));   /* flat battery: it still turns to look, but it does not get up */
  if (R.delay > 0 && mood !== 'droop') steps = [{ d: R.delay, manner: steps[0].manner }].concat(steps);
  R.act = steps; R.ai = 0; R.at = 0; R.mood = mood; R.target = pt(target); R.acts++; if (R.log.length < 40) R.log.push({ t: +R.t.toFixed(2), mood }); return R;
}
function rest(R) { R.act = null; R.target = null; R.mood = R.low ? 'droop' : 'rest'; R.idleAt = Math.max(R.idleAt, R.t + C.IDLE_MIN * .6); return R; }
function track(R, p) { if (R.target && p) { R.target.x = +p.x; R.target.y = +p.y || 0; R.target.z = +p.z; } return R; }

/* ---------------- the neck arm: where things are ---------------- */
const NG = PARTS.neck_arm.geo, SG = PARTS.eye_stalk.geo;
const BODY0 = { x: 0, y: 0, z: 0, yaw: 0, k: 1, mount: [0, 1, 0] };
/* the chain in the mount's frame (x right, y up, z forward of the BODY): elbow, wrist pin, the middle of the head, and the way the face points */
function neckChain(R) {
  const j = R.j, sw = j.sw.x, t1 = j.lean.x, t2 = t1 + j.elbow.x, phi = t2 + j.wrist.x, L2 = NG.L2 + j.ext.x * NG.TRAVEL, s = Math.sin(sw), c = Math.cos(sw);
  const ez = Math.sin(t1) * NG.L1, ey = Math.cos(t1) * NG.L1, wz = ez + Math.sin(t2) * L2, wy = ey + Math.cos(t2) * L2, hz = wz + Math.sin(phi) * NG.SEAT, hy = wy + Math.cos(phi) * NG.SEAT;
  const ct = Math.cos(j.turn.x), st = Math.sin(j.turn.x), fx = st, fy = -ct * Math.sin(phi), fz = ct * Math.cos(phi);   /* the face, in the swivel's frame */
  return { elbow: [s * ez, ey, c * ez], wrist: [s * wz, wy, c * wz], head: [s * hz, hy, c * hz], face: [fx * c + fz * s, fy, -fx * s + fz * c], L2, phi };
}
const toWorld = (B, m, p) => { const k = B.k || 1, lx = (m[0] + p[0]) * k, ly = (m[1] + p[1]) * k, lz = (m[2] + p[2]) * k, s = Math.sin(B.yaw), c = Math.cos(B.yaw); return { x: B.x + lx * c + lz * s, y: B.y + ly, z: B.z - lx * s + lz * c }; };
function neckHeadAt(R, B) { B = B || BODY0; return toWorld(B, B.mount, neckChain(R).head); }
/* which way the face points: yaw against the body's forward, pitch (negative = below the horizon) */
function neckGaze(R) { const f = neckChain(R).face; return { yaw: Math.atan2(f[0], f[2]), pitch: Math.asin(clamp(f[1], -1, 1)), face: f }; }
/* a point on the ground ahead of the body (the floor in front of the wheel), fwd in the robot's own units */
function floorAhead(B, fwd, lat) { const k = B.k || 1, s = Math.sin(B.yaw), c = Math.cos(B.yaw), f = fwd * k, l = (lat || 0) * k; return { x: B.x + l * c + f * s, y: B.y, z: B.z - l * s + f * c }; }

/* ---------------- the neck arm: the acts (each is the arm doing something an arm does: unfold, swing, lean in, reach, nod) ---------------- */
const UP = { lean: -.3, elbow: .55, ext: .25 }, OVER = { lean: .5, elbow: .8 };   /* standing tall; leaning in over something */
function neckLookAt(R, p, o) { o = o || {}; return start(R, o.mood || 'look', p, [{ d: o.hold === undefined ? 2.6 : o.hold, lean: -.1, elbow: .9, ext: .2, look: true, roll: 0, manner: 'lively' }]); }
/* before a grip: unfold and rear up, THEN swing to the piece, THEN lean in over it and reach, and stay on it */
function neckPeer(R, p) { return start(R, 'peer', p, [{ d: .34, lean: -.45, elbow: .8, ext: .1, manner: 'lively' }, { d: .45, lean: -.2, elbow: .7, ext: .25, look: true, pitchK: .4, manner: 'lively' }, { d: Infinity, lean: OVER.lean, elbow: OVER.elbow, reach: true, look: true, manner: 'lively' }]); }
/* before setting off: unfold tall, a look left, a look right (the arm leans with each look), then forward */
function neckScan(R) { return start(R, 'scan', null, [{ d: .36, lean: UP.lean, elbow: UP.elbow, ext: UP.ext, yaw: 0, pitch: 0, roll: 0, manner: 'lively' }, { d: .6, sw: .75, yaw: 1.35, pitch: -.1, lean: -.1, elbow: .8, roll: .12, manner: 'lively' }, { d: .75, sw: -.75, yaw: -1.35, pitch: -.1, lean: -.1, elbow: .8, roll: -.12, manner: 'lively' }, { d: .45, sw: 0, yaw: 0, pitch: 0, lean: UP.lean, elbow: UP.elbow, roll: 0, manner: 'lively' }]); }
/* look down at the floor in front of the wheel: rear up, swing the arm over the wheel, reach out and hang the head over the spot, a small tilt, then fold away */
function neckFloor(R, p) { return start(R, 'floor', p, [{ d: .4, sw: 0, lean: -.6, elbow: 1.5, ext: 0, yaw: 0, pitch: .1, roll: 0, manner: 'lively' }, { d: .5, lean: .6, elbow: .6, ext: .35, yaw: 0, pitch: -.6, manner: 'lively' },
  { d: 1.5, lean: .8, elbow: .9, ext: 1, look: !!p, yaw: 0, pitch: -1.3, manner: 'lively' }, { d: .7, lean: .8, elbow: .9, ext: 1, look: !!p, yaw: 0, pitch: -1.3, roll: .3, manner: 'lively' }, { d: .5, lean: .7, elbow: 1.0, ext: .8, look: !!p, yaw: 0, pitch: -1.3, roll: 0, manner: 'lively' }]); }
/* a refused grip: pulls right back and tilts (what?), then comes in close from the other side for a second look */
function neckRefused(R, p) { const tg = p || R.target; return start(R, 'puzzled', tg, [{ d: .7, lean: -.9, elbow: 1.5, ext: 0, look: !!tg, pitchK: .6, roll: .45, manner: 'lively' }, { d: 1.1, lean: .7, elbow: .9, ext: .8, look: !!tg, roll: -.34, manner: 'lively' }, { d: .5, lean: OVER.lean, elbow: OVER.elbow, ext: .4, look: !!tg, roll: 0, manner: 'lively' }]); }
const NECK_DROOP = { sw: 0, lean: .9, elbow: 1.5, ext: .2, yaw: 0, pitch: -1.1, roll: .16 };
const STALK_DROOP = { ext: .12, sw: 0, tilt: -.6 };

/* ---------------- the eye stalk: the acts ---------------- */
function stalkEyeAt(R, B) { B = B || BODY0; return toWorld(B, B.mount, [0, SG.SEAT + R.j.ext.x * SG.TRAVEL, 0]); }
function stalkGaze(R) { return { yaw: R.j.sw.x, pitch: R.j.tilt.x }; }
function stalkPop(R) { return start(R, 'pop', null, [{ d: .5, ext: .9, sw: 0, tilt: .2, manner: 'pop' }, { d: .6, ext: .7, tilt: 0, manner: 'lively' }]); }
function stalkLookAt(R, p, o) { o = o || {}; return start(R, o.mood || 'look', p, [{ d: .25, ext: o.h === undefined ? .75 : o.h, manner: 'pop' }, { d: o.hold === undefined ? 2.6 : o.hold, look: true, manner: 'lively' }]); }
function stalkPeer(R, p) { return start(R, 'peer', p, [{ d: .3, ext: .9, manner: 'pop' }, { d: Infinity, ext: R.side > 0 ? .85 : .55, look: true, manner: 'lively' }]); }
/* before setting off: up, and each stalk looks to its OWN side first, then the other way, then forward */
function stalkScan(R) { const s = R.side || 1; return start(R, 'scan', null, [{ d: .3, ext: .9, sw: 0, tilt: 0, manner: 'pop' }, { d: .6, sw: 1.3 * s, tilt: -.1, manner: 'lively' }, { d: .75, sw: -1.0 * s, tilt: -.1, ext: .7, manner: 'lively' }, { d: .45, sw: 0, tilt: 0, ext: .8, manner: 'lively' }]); }
/* a refused grip: one stalk ducks and the other cranes (which one is decided by its side), then they swap */
function stalkRefused(R, p) { const tg = p || R.target, up = R.side > 0; return start(R, 'puzzled', tg, [{ d: .7, ext: up ? .92 : .3, look: !!tg, manner: 'lively' }, { d: 1.0, ext: up ? .35 : .9, look: !!tg, manner: 'lively' }, { d: .5, ext: .7, look: !!tg, manner: 'lively' }]); }
function stalkRetract(R) { return start(R, 'retract', null, [{ d: .8, ext: 0, sw: 0, tilt: 0, manner: 'calm' }]); }

/* ---------------- the battery (version 1's rule: under LOW it hangs, back over FULL it pops up) ---------------- */
function setCharge(R, c) {
  R.charge = c;
  if (!R.low && c < C.LOW) { R.low = true; start(R, 'droop', null, [Object.assign({ d: Infinity, manner: 'heavy' }, R.kind === 'neck' ? NECK_DROOP : STALK_DROOP)]); }
  else if (R.low && c >= C.FULL) { R.low = false; if (R.kind === 'neck') start(R, 'pop', null, [{ d: .55, sw: 0, lean: 0, elbow: .15, ext: .9, yaw: 0, pitch: .3, roll: 0, manner: 'pop' }, { d: .7, lean: UP.lean, elbow: UP.elbow, ext: UP.ext, pitch: 0, manner: 'lively' }]); else stalkPop(R); }
  return R;
}

/* ---------------- one small step ---------------- */
const lim = (R, k, v) => clamp(v, R.table[k][2], R.table[k][3]);
function aimAt(R, B, p) {   /* yaw against the body and pitch from the eye to a world point */
  const h = R.kind === 'neck' ? neckHeadAt(R, B) : stalkEyeAt(R, B), dx = p.x - h.x, dz = p.z - h.z, dy = p.y - h.y, r = Math.hypot(dx, dz);
  return { yaw: r < 1e-6 ? 0 : wrap(Math.atan2(dx, dz) - B.yaw), pitch: Math.atan2(dy, Math.max(r, 1e-6)), dist: r / (B.k || 1) };
}
function idle(R) {
  const r = R.rnd, side = r() < .5 ? -1 : 1; R.idleAt = R.t + C.IDLE_MIN + r() * (C.IDLE_MAX - C.IDLE_MIN); R.glances++; R.mood = 'idle'; R.ai = 0; R.at = 0;
  if (R.kind === 'neck') R.act = [{ d: 1.7 + r() * .8, lean: -1.0 + r() * .3, elbow: 2.0 - r() * .4, yaw: side * (.5 + r() * .7), sw: side * .25, pitch: -.05 - r() * .2, roll: 0, manner: 'calm' }, { d: 1.3, rest: true, manner: 'calm' }];
  else R.act = [{ d: 1.6 + r() * 1.2, ext: .35 + r() * .5, sw: side * (.4 + r() * 1.2), tilt: -.2 + r() * .3, manner: 'calm' }, { d: 1.0 + r() * .6, sw: -side * r() * .8, manner: 'calm' }, { d: 1.2, rest: true, manner: 'calm' }];
}
function sub(R, dt, B) {
  R.t += dt; const j = R.j, T = R.table; let manner = R.low ? 'heavy' : 'calm', s = null;
  if (R.act) { R.at += dt; while (R.act && R.at >= R.act[R.ai].d) { R.at -= R.act[R.ai].d; R.ai++; if (R.ai >= R.act.length) { R.act = null; R.target = null; R.mood = R.low ? 'droop' : 'rest'; R.idleAt = Math.max(R.idleAt, R.t + C.IDLE_MIN * .6); } } }
  if (!R.act && !R.low && R.t >= R.idleAt) idle(R);
  if (R.act) s = R.act[R.ai]; else s = R.low ? (R.kind === 'neck' ? NECK_DROOP : STALK_DROOP) : { rest: true };
  manner = s.manner || manner;
  if (s.rest) { for (const k in T) j[k].g = T[k][6]; R.gY = 0; R.gP = 0; }
  if (R.kind === 'neck') {
    for (const k of ['sw', 'lean', 'elbow', 'ext', 'roll']) if (s[k] !== undefined) j[k].g = s[k];
    if (s.yaw !== undefined) R.gY = s.yaw; if (s.pitch !== undefined) R.gP = s.pitch;
    if (s.look && R.target) { const a = aimAt(R, B, R.target); R.gY = a.yaw; R.gP = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); j.sw.g = a.yaw; if (s.reach) j.ext.g = clamp((a.dist - .55) / 1.1, .1, 1); }
    j.sw.g = lim(R, 'sw', j.sw.g);
    if (!s.rest) {   /* the wrist: the turn takes what the swivel has not yet swung, the nod takes out the lean of the arm, so the face keeps its line */
      const P = clamp(R.gP, -1.45, 1.0), d = clamp(wrap(R.gY - j.sw.x), -C.NECK_TURN_AIM, C.NECK_TURN_AIM), turn = Math.asin(clamp(Math.cos(P) * Math.sin(d), -1, 1)), phi = Math.atan2(-Math.sin(P), Math.cos(P) * Math.cos(d));
      j.turn.g = turn; j.wrist.g = phi - (j.lean.x + j.elbow.x);
    }
  } else {
    for (const k of ['ext', 'sw', 'tilt']) if (s[k] !== undefined) j[k].g = s[k];
    if (s.look && R.target) { const a = aimAt(R, B, R.target); j.sw.g = a.yaw; j.tilt.g = a.pitch; }
  }
  R.manner = manner; const m = SPRING[manner] || SPRING.calm, slow = manner === 'heavy' ? .35 : 1;
  for (const k in T) { const q = j[k], d = T[k]; q.g = clamp(q.g, d[2], d[3]); const r = spring(q.x, q.v, q.g, m[0] * d[5], m[1], d[4] * slow, dt); q.x = r[0]; q.v = r[1];
    if (q.x < d[0]) { q.x = d[0]; if (q.v < 0) q.v = 0; } if (q.x > d[1]) { q.x = d[1]; if (q.v > 0) q.v = 0; } }   /* the end stops */
}
/* one frame: small fixed steps inside, so a slow page moves the same way as a fast one */
function step(R, dt, body) { if (!(dt > 0)) return R; dt = Math.min(dt, .5); const B = body || BODY0, n = Math.ceil(dt / (1 / 120)), h = dt / n; for (let i = 0; i < n; i++) sub(R, h, B); return R; }
const settled = R => { for (const k in R.j) { const q = R.j[k]; if (Math.abs(q.v) > .012 || Math.abs(q.g - q.x) > .012) return false; } return true; };
const inLimits = R => { for (const k in R.j) { const q = R.j[k], d = R.table[k]; if (!(q.x >= d[0] - 1e-9 && q.x <= d[1] + 1e-9)) return false; } return true; };
const joints = R => { const o = {}; for (const k in R.j) o[k] = R.j[k].x; return o; };

const api = { SIZES, MOUNTS, PARTS, C, mountsOf, mountOf, partsList, fitState, addRobot, canFit, fit, unfit, fittedOf, fromFlag,
  createNeck, createStalk, rest, track, setCharge, step, settled, inLimits, joints, wrap,
  neckChain, neckHeadAt, neckGaze, floorAhead, neckLookAt, neckPeer, neckScan, neckFloor, neckRefused,
  stalkEyeAt, stalkGaze, stalkPop, stalkLookAt, stalkPeer, stalkScan, stalkRefused, stalkRetract };
root.LI_MOUNTS_MODEL = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
