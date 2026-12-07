/* MODULAR MOUNTS AND THE FIRST TWO UPGRADE PARTS, the pure model (no THREE, no page: runs under node, tests in head/tests/test_mounts.js).
   Owner, 5 December 12:20 to 12:30 (GIFT_MASTER_PLAN.md, "heads and eyes follow nature"):
     every robot has eyes as standard (its ORIGINAL head, fixed, untouched). Robots are modular: each has MOUNTS (sockets) of a named size, two sizes for now (small, large).
     Any part of a size fits any mount of that size. Moving parts are OPTIONAL upgrades: nothing moving is there until a part is fitted.
   WHAT IS HERE
     MOUNTS   per robot kind: id, size, where the page finds the place on the real model (a node of the rig, an offset, or the top surface of a node).
     PARTS    the catalogue entries (id, name, mount size, joints with limits, PROPOSAL price, one line of catalogue text). Exported for a later job; nothing here orders or pays.
     FIT      fit(state, robot, mount, part): the size must match and the mount must be free. unfit() frees it. fromFlag('neck,stalks') is the page's stand-in for the catalogue.
     NECK ARM (roller, small mount where the head sits): base swivel, lean joint, elbow, telescopic section, wrist (nod, turn, tilt). The robot's own head rides on the wrist.
     EYE STALK (crab, one per small head mount): the two stalks grow from ONE BASE where the crab's head was, each splayed 45 degrees outward (a V from the front), one eye on each:
               splay (the fold hinge), extend, swivel, nod. Each stalk is its own rig with its own springs, delays and idle clock. Stowed, a stalk lies folded down sideways along the front edge.
               While a stalk is fitted the crab's OWN head and eyes are taken off (ownHeadShown, eyesOf): the stalk eyes are its only eyes. Taking the stalks off puts the head back.
               Two eye STYLES for the one part (id eye_stalk): round (a white eyeball with a pupil) and slot (a dark ball with bright slots, the look of the crab's own visor).
   MOTION   the spring and the acts are version 1's (head/head_model.js: spring(), rng(), the manners lively / calm / heavy / pop). A rig is a set of named joints; each joint is a damped spring toward
            its goal with a hard limit and a speed limit, and its own quickness, so the joints do not arrive together: the base swings, the lean follows, the wrist is quickest (like the boom).
            An ACT is a list of timed steps of joint goals. The neck's wrist is solved every step so the FACE keeps its line while the arm moves under it.
   STOWED   every part is stowed by default (the neck folded with the head on its own place, a stalk down in its socket): it comes out only for an act and goes back when the act ends.
   HEADROOM setHeadroom(rig, false) = there is no clear room above (parked in its bay, under any roof). Then nothing leaves stow, whatever is asked: the neck's swivel, lean, elbow and telescope stay
            at rest and a stalk stays down; only the head on its wrist (or the eye in its socket) turns and nods a little, a low sideways look. A part that is out when the room goes folds away at once.
   FRAMES   a body B = { x, y, z, yaw, k, mount: [lx, ly, lz] }: where the robot stands, its heading, its drawn scale, and the mount in the robot's own units (x right, y up, z forward).
            Angles: lean and elbow are measured from straight up toward the swivel's forward; phi = lean + elbow + wrist is the head's nod (0 = level, positive = down). */
(function (root) {
'use strict';
const H1 = root.LI_HEAD_MODEL || (typeof require !== 'undefined' ? require('./head_model.js') : null);
const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = H1.wrap, spring = H1.spring, rng = H1.rng, SPRING = H1.C.SPRING;
const SIZES = ['small', 'large'];

/* ---------------- the mounts ---------------- */
/* source: how the page finds the place on the real model. node = a named node of the rig; offset = added in the node's parent's units; top = stand on the top surface of that node at [x, z] of the robot's frame.
   socket (the roller's head): the standard head stands on a thin fixed post that rises from a collar on the body (both are part of the chassis mesh). A part fitted here stands IN THAT COLLAR, in place of
   the post: at = the middle of the collar's top face, pivot = how far above it the part's first joint is, clearAbove = the chassis has nothing but the post above this height (the page hides those faces
   while a part is fitted and shows them again when it is taken off). Measured on the roller's model (recipe 4a928af14b); if the page does not find the post there it stands the part on the head's own place.
   carries: what already sits there on the standard robot and rides on a fitted part (the roller's own head). The large mounts are where the tool boom stands (grip_view.js); no part here uses them yet. */
const MOUNTS = {
  roller: [
    { id: 'head', size: 'small', name: 'Head socket', source: { node: 'head', offset: [0, -.03, 0], socket: { node: 'chassis', at: [0, .672, -.052], pivot: .048, clearAbove: .75 } }, carries: 'head', takesHead: ['camera'] },
    { id: 'deck', size: 'large', name: 'Tool deck', source: { node: 'arm_base', offset: [0, 0, 0] } }],
  crab: [
    { id: 'head_l', size: 'small', name: 'Left head socket', source: { node: 'head', base: [.03, -.014, .04], side: 1, at: [.03, .51, .25] }, takesHead: ['stalk'] },
    { id: 'head_r', size: 'small', name: 'Right head socket', source: { node: 'head', base: [-.03, -.014, .04], side: -1, at: [-.03, .51, .25] }, takesHead: ['stalk'] },
    { id: 'deck', size: 'large', name: 'Tool deck', source: { node: 'arm_base', offset: [0, 0, 0] } }]
};
/* the crab's two small mounts are ONE BASE where its head was (base: the hinge against the head node's own place; at: the same in the robot's units, head node at 0, 0.524, 0.21 on model bb1ec8a239).
   takesHead: the kinds of part that take the robot's own head off while they are fitted on this mount (a stalk on the crab's head base, the camera head on the roller's socket; the neck arm carries the head instead).
   OUTLINE: the body's plan outline in the robot's units (half width, front edge): a stowed part must lie inside it. */
const OUTLINE = { crab: { halfWidth: .351, front: .283 } };
const mountsOf = kind => (MOUNTS[kind] || []).slice();
const mountOf = (kind, id) => (MOUNTS[kind] || []).find(m => m.id === id) || null;

/* ---------------- the parts (catalogue entries; prices are PROPOSALS in delivery credit, the same money as the battery kit at 180) ---------------- */
/* a joint: [hard min, hard max, goal min, goal max, speed limit per second, quickness (times the manner's frequency), rest] */
const NECK_J = {
  sw:    [-2.6, 2.6, -2.4, 2.4, 5, .75, 0],          /* base swivel */
  lean:  [-1.5, 1.05, -1.4, .95, 4, .8, -.9001],      /* lean joint: the first link, from straight up; at rest it leans back */
  elbow: [0, 3.0, .1, 2.9, 6, 1, 2.6882],            /* the second link against the first; at rest folded forward and down between the first link's two bars */
  ext:   [0, 1, 0, .92, 3, .9, 0],                   /* telescopic section, 0 = in */
  wrist: [-2.4, 1.3, -2.25, 1.15, 7, 1.4, -1.7881],   /* the nod. The three rest angles put the head, level, exactly where the standard head sits (see REST_HEAD) */
  turn:  [-1.1, 1.1, -.95, .95, 8, 1.6, 0],          /* the head turns on the wrist */
  roll:  [-.6, .6, -.5, .5, 6, 1.3, 0]               /* the puzzled tilt */
};
const STALK_J = {
  ext:  [0, 1, 0, .92, 3.2, 1, 0],                   /* the stalk, 0 = down in its socket */
  sw:   [-2.9, 2.9, -2.7, 2.7, 7, 1.1, 0],           /* the stalk turns */
  tilt: [-.8, .8, -.7, .7, 6, 1.5, 0],               /* the eye nods (negative = down) */
  splay: [.5, 1.65, PI / 4, PI / 2, 6, 1.2, PI / 2] /* the fold hinge at the base: the stalk's angle from straight up, outward. At rest it lies flat sideways (a quarter turn); up, it stands at 45 degrees */
};
/* the camera head (version 1's pole, kept as one more optional part): a telescopic pole, a camera box that turns, nods and tilts, and ONE EYE in its lens:
   the pupil glances about on its own (ex, ey: -1..1 across the lens) and a shutter lid blinks (lid: 0 open, 1 shut). */
const CAM_J = {
  h:     [0, 1, 0, .9, 2.6, 1, 0],                   /* the pole, 0 = right down */
  yaw:   [-2.7, 2.7, -2.45, 2.45, 7, 1, 0],
  pitch: [-1.1, .7, -1.0, .55, 6, 1.2, 0],           /* negative = down */
  roll:  [-.6, .6, -.5, .5, 5, 1.3, 0],
  ex:    [-1, 1, -1, 1, 16, 3, 0],                   /* the pupil: quick */
  ey:    [-1, 1, -1, 1, 16, 3, 0],
  lid:   [0, 1, 0, 1, 24, 4, 0]                      /* the shutter: quickest */
};
const PARTS = {
  neck_arm: { id: 'neck_arm', name: 'Neck arm', size: 'small', kind: 'neck', price: 160, proposal: true, text: 'A folding neck. The head can peer, crane and look down.', joints: NECK_J,
    geo: { L1: .22, L2: .24, TRAVEL: .36, SEAT: .08, REST_HEAD: [0, .165, .062] } },   /* REST_HEAD: the head's middle against the first joint when folded = the roller's own head place against its socket */   /* link lengths, telescopic travel and the head's seat over the wrist pin, in the robot's own units */
  eye_stalk: { id: 'eye_stalk', name: 'Eye stalk', size: 'small', kind: 'stalk', price: 60, proposal: true, text: 'A pop-up stalk with one eye, round or slot. Fit two.', joints: STALK_J,
    style: 'round', styles: { round: { id: 'round', name: 'Round eye', text: 'A pop-up stalk with a round white eye. Fit two.' }, slot: { id: 'slot', name: 'Slot eye', text: 'A pop-up stalk with a dark slot eye. Fit two.' } },
    geo: { TRAVEL: .26, SEAT: .2, SPLAY: PI / 4, EYE_R: .048, GATE: 1.2 } },   /* SEAT: the eye's middle from the hinge, stalk in. SPLAY: the angle from straight up when it is up. GATE: flatter than this the telescope stays in */
  camera_head: { id: 'camera_head', name: 'Camera head', size: 'small', kind: 'camera', price: 120, proposal: true, text: 'A pop-up pole with a camera eye that glances about.', joints: CAM_J,
    geo: { TRAVEL: .55, SEAT: .11, EYE_YAW: .5, EYE_PITCH: .4 }, replaces: 'head' }   /* SEAT: the box's middle over the mount, pole down. EYE_*: how far off the box's line the pupil can look. On a head mount it takes the head's place */
};
const partsList = () => Object.keys(PARTS).map(k => { const p = PARTS[k]; return { id: p.id, name: p.name, size: p.size, price: p.price, proposal: true, text: p.text, joints: Object.keys(p.joints).map(j => ({ id: j, min: p.joints[j][0], max: p.joints[j][1] })), style: p.style || null, styles: p.styles ? Object.keys(p.styles).map(k => ({ id: k, name: p.styles[k].name, text: p.styles[k].text, price: p.price, proposal: true })) : [] }; });

/* ---------------- the fit rule ---------------- */
/* state: { [robotId]: { kind, fitted: { [mountId]: partId }, style: { [mountId]: styleId } } } . Returns { ok: true } or { ok: false, why } and changes the state only on ok.
   style: a part with styles takes one of them (its default if none is asked); an unknown style, or a style asked of a part that has none, is refused. */
function fitState() { return {}; }
function addRobot(S, id, kind) { if (!S[id]) S[id] = { kind, fitted: {}, style: {} }; return S; }
function canFit(S, id, mountId, partId, style) {
  const r = S[id]; if (!r) return { ok: false, why: 'unknown_robot' };
  const m = mountOf(r.kind, mountId); if (!m) return { ok: false, why: 'unknown_mount' };
  const p = PARTS[partId]; if (!p) return { ok: false, why: 'unknown_part' };
  if (SIZES.indexOf(m.size) < 0 || p.size !== m.size) return { ok: false, why: 'wrong_size' };
  if (r.fitted[mountId]) return { ok: false, why: 'mount_taken' };
  if (style !== undefined && style !== null && !(p.styles && p.styles[style])) return { ok: false, why: 'unknown_style' };
  return { ok: true, style: p.styles ? (style || p.style) : null };
}
function fit(S, id, mountId, partId, style) { const c = canFit(S, id, mountId, partId, style); if (c.ok) { S[id].fitted[mountId] = partId; if (c.style) S[id].style[mountId] = c.style; } return c; }
function unfit(S, id, mountId) { const r = S[id]; if (!r || !r.fitted[mountId]) return { ok: false, why: 'nothing_fitted' }; const part = r.fitted[mountId]; delete r.fitted[mountId]; delete r.style[mountId]; return { ok: true, part }; }
const fittedOf = (S, id) => S[id] ? Object.keys(S[id].fitted).map(m => ({ mount: m, part: S[id].fitted[m], style: S[id].style[m] || null })) : [];
/* is the robot's OWN head (and its own eyes) on show? Not while a part that takes the head off is fitted on a mount that says so. Nothing fitted: always yes. */
function ownHeadShown(S, id) { const r = S[id]; if (!r) return true; for (const m in r.fitted) { const mt = mountOf(r.kind, m), p = PARTS[r.fitted[m]]; if (mt && p && mt.takesHead && mt.takesHead.indexOf(p.kind) >= 0) return false; } return true; }
/* the eyes a robot has to see with: its own (only while its head is on show) and one for each fitted stalk or camera head */
function eyesOf(S, id) { const own = ownHeadShown(S, id), parts = fittedOf(S, id).filter(f => PARTS[f.part].kind === 'stalk' || PARTS[f.part].kind === 'camera').length; return { own, parts, any: own || parts > 0 }; }
/* the page's eye flag (&eyes=round, the default, or &eyes=slot); anything else is the default */
const styleFlag = e => PARTS.eye_stalk.styles[String(e || '')] ? String(e) : PARTS.eye_stalk.style;
/* the page's flag (&fit=neck,stalks) as a list of fits by robot kind; unknown words are ignored; nothing = nothing fitted */
function fromFlag(s, eyes) {
  const w = String(s || '').split(',').map(x => x.trim()).filter(Boolean), out = [];
  if (w.indexOf('neck') >= 0) out.push({ kind: 'roller', mount: 'head', part: 'neck_arm' });
  if (w.indexOf('camera') >= 0) out.push({ kind: 'roller', mount: 'head', part: 'camera_head' });   /* with neck as well, the fit rule refuses this one: the socket is taken */
  if (w.indexOf('stalks') >= 0) { const style = styleFlag(eyes); out.push({ kind: 'crab', mount: 'head_l', part: 'eye_stalk', style }); out.push({ kind: 'crab', mount: 'head_r', part: 'eye_stalk', style }); }
  return out;
}

/* ---------------- a rig: named joints on springs, an act, a mood ---------------- */
const C = { LOW: H1.C.LOW, FULL: H1.C.FULL, IDLE_MIN: 6, IDLE_MAX: 13, NECK_TURN_AIM: 1.2 };
function rigOf(kind, table, o) {
  o = o || {}; const j = {}; for (const k in table) j[k] = { x: table[k][6], v: 0, g: table[k][6] };
  const rnd = rng((o.seed || 7) * 2654435761); for (let i = 0; i < 6; i++) rnd();   /* a small seed starts the generator near zero: run it in */
  return { kind, table, j, act: null, ai: 0, at: 0, t: 0, mood: 'rest', manner: 'calm', target: null, gY: 0, gP: 0, charge: 1, low: false, room: true, side: o.side || 0, delay: o.delay || 0,
    idleAt: C.IDLE_MIN + rnd() * (C.IDLE_MAX - C.IDLE_MIN) * .6, rnd, acts: 0, glances: 0, log: [] };
}
const createNeck = o => rigOf('neck', NECK_J, o);
const createCamera = o => { const R = rigOf('camera', CAM_J, o); R.eyeT = .4; R.blinkT = 1.5; R.blink = 0; R.ex0 = 0; R.ey0 = 0; R.blinks = 0; R.saccades = 0; return R; };
/* a stalk: side -1 = the robot's right, +1 = its left (it decides which way it looks first). Its own seed and a small delay make two stalks move differently on the same order. */
const createStalk = o => { o = o || {}; const side = o.side || 1, R = rigOf('stalk', STALK_J, { side, seed: o.seed || (side > 0 ? 23 : 41), delay: o.delay === undefined ? (side > 0 ? 0 : .18) : o.delay }); R.style = styleFlag(o.style); R.wE = 0; return R; };
const pt = p => p ? { x: +p.x, y: +p.y || 0, z: +p.z } : null;
function start(R, mood, target, steps) {
  if (R.low && mood !== 'droop' && mood !== 'pop') steps = steps.map(s => Object.assign({}, s, R.kind === 'neck' ? { lean: -.9, elbow: 2.6, ext: 0 } : R.kind === 'camera' ? { h: Math.min(s.h === undefined ? 1 : s.h, .12) } : { ext: Math.min(s.ext === undefined ? 1 : s.ext, .2) }, { manner: 'heavy' }));   /* flat battery: it still turns to look, but it does not get up */
  if (R.delay > 0 && mood !== 'droop') steps = [{ d: R.delay, manner: steps[0].manner }].concat(steps);
  R.act = steps; R.ai = 0; R.at = 0; R.mood = mood; R.target = pt(target); R.acts++; if (R.log.length < 40) R.log.push({ t: +R.t.toFixed(2), mood }); return R;
}
function rest(R) { R.act = null; R.target = null; R.mood = R.low ? 'droop' : 'rest'; R.idleAt = Math.max(R.idleAt, R.t + C.IDLE_MIN * .6); return R; }
/* is there clear room above the robot? (the page says: not when parked in its bay or under a roof) */
function setHeadroom(R, clear) { R.room = !!clear; return R; }
const STOW = { neck: ['sw', 'lean', 'elbow', 'ext'], stalk: ['ext', 'splay'], camera: ['h'] }, NO_ROOM_PITCH = .35;
const stowed = R => STOW[R.kind].every(k => Math.abs(R.j[k].x - R.table[k][6]) < .02);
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
const NECK_DROOP = { sw: 0, lean: .7, elbow: 1.3, ext: 0, yaw: 0, pitch: -1.1, roll: .16 };   /* sagged forward, the head hanging just clear of the wheel */
const STALK_DROOP = { ext: .12, sw: 0, tilt: -.6, splay: 1.15 };   /* sagged outward, barely out */

/* ---------------- the eye stalk: the acts ---------------- */
/* the stalk's line from its hinge, in the robot's frame: splayed outward to ITS side (side +1 = the robot's left, +x), never fore or aft */
function stalkAxis(R) { const a = R.j.splay.x, s = R.side > 0 ? 1 : -1; return [s * Math.sin(a), Math.cos(a), 0]; }
const stalkLen = R => SG.SEAT + R.j.ext.x * SG.TRAVEL;
function stalkEyeAt(R, B) { B = B || BODY0; const a = stalkAxis(R), L = stalkLen(R); return toWorld(B, B.mount, [a[0] * L, a[1] * L, 0]); }
/* how far out sideways from the robot's middle line the eye reaches (its far edge), and how high over the hinge its top is, in the robot's units; m = the mount (hinge) in the robot's units */
function stalkReach(R, m) { const a = stalkAxis(R), L = stalkLen(R); return { out: Math.abs(m[0] + a[0] * L) + SG.EYE_R, up: a[1] * L + SG.EYE_R, z: m[2] }; }
function stalkGaze(R) { return { yaw: R.j.sw.x, pitch: R.j.tilt.x }; }
function stalkPop(R) { return start(R, 'pop', null, [{ d: .5, ext: .9, sw: 0, tilt: .2, manner: 'pop' }, { d: .6, ext: .7, tilt: 0, manner: 'lively' }]); }
function stalkLookAt(R, p, o) { o = o || {}; return start(R, o.mood || 'look', p, [{ d: .25, ext: o.h === undefined ? .75 : o.h, manner: 'pop' }, { d: o.hold === undefined ? 2.6 : o.hold, look: true, manner: 'lively' }]); }
function stalkPeer(R, p) { return start(R, 'peer', p, [{ d: .3, ext: .9, manner: 'pop' }, { d: Infinity, ext: R.side > 0 ? .85 : .55, look: true, manner: 'lively' }]); }
/* before setting off: up, and each stalk looks to its OWN side first, then the other way, then forward */
function stalkScan(R) { const s = R.side || 1; return start(R, 'scan', null, [{ d: .3, ext: .9, sw: 0, tilt: 0, manner: 'pop' }, { d: .6, sw: 1.3 * s, tilt: -.1, manner: 'lively' }, { d: .75, sw: -1.0 * s, tilt: -.1, ext: .7, manner: 'lively' }, { d: .45, sw: 0, tilt: 0, ext: .8, manner: 'lively' }]); }
/* a refused grip: one stalk ducks and the other cranes (which one is decided by its side), then they swap */
function stalkRefused(R, p) { const tg = p || R.target, up = R.side > 0; return start(R, 'puzzled', tg, [{ d: .7, ext: up ? .92 : .3, look: !!tg, manner: 'lively' }, { d: 1.0, ext: up ? .35 : .9, look: !!tg, manner: 'lively' }, { d: .5, ext: .7, look: !!tg, manner: 'lively' }]); }
function stalkRetract(R) { return start(R, 'retract', null, [{ d: .8, ext: 0, sw: 0, tilt: 0, manner: 'calm' }]); }

/* ---------------- the camera head: the acts (version 1's, on the stow rule: the pole is right down unless an act wants it up) ---------------- */
const CG = PARTS.camera_head.geo;
function camHeadAt(R, B) { B = B || BODY0; return toWorld(B, B.mount, [0, CG.SEAT + R.j.h.x * CG.TRAVEL, 0]); }
/* where the EYE looks: the box's line plus the pupil's own glance */
function camGaze(R) { return { yaw: R.j.yaw.x + R.j.ex.x * CG.EYE_YAW, pitch: R.j.pitch.x + R.j.ey.x * CG.EYE_PITCH, boxYaw: R.j.yaw.x, boxPitch: R.j.pitch.x }; }
function camLookAt(R, p, o) { o = o || {}; return start(R, o.mood || 'look', p, [{ d: o.hold === undefined ? 2.6 : o.hold, h: o.h === undefined ? .5 : o.h, look: true, manner: 'lively' }]); }
function camPeer(R, p) { return start(R, 'peer', p, [{ d: .32, h: .9, manner: 'lively' }, { d: .45, h: .9, look: true, pitchK: .35, manner: 'lively' }, { d: Infinity, h: .6, look: true, manner: 'lively' }]); }
function camScan(R) { return start(R, 'scan', null, [{ d: .3, h: .85, yaw: 0, pitch: 0, roll: 0, manner: 'lively' }, { d: .55, h: .85, yaw: 1.25, pitch: -.12, manner: 'lively' }, { d: .7, h: .85, yaw: -1.25, pitch: -.12, manner: 'lively' }, { d: .4, h: .6, yaw: 0, pitch: 0, manner: 'lively' }]); }
function camRefused(R, p) { const tg = p || R.target; return start(R, 'puzzled', tg, [{ d: .7, h: .82, look: !!tg, pitchK: .6, roll: .5, manner: 'lively' }, { d: 1.1, h: .4, look: !!tg, roll: -.34, manner: 'lively' }, { d: .5, h: .6, look: !!tg, roll: 0, manner: 'lively' }]); }
const CAM_DROOP = { h: 0, yaw: 0, pitch: -.9, roll: .16 };
/* the eye, every small step: with a target the pupil goes to it AHEAD of the box (it takes the angle the box has not turned yet); with none it glances about on its own clock; it blinks; sleepy when low */
function camEye(R, B, dt) {
  const j = R.j, r = R.rnd; let gx = 0, gy = 0;
  R.eyeT -= dt; if (R.eyeT <= 0) { R.eyeT = .5 + r() * 1.7; const big = r() < .6; R.ex0 = big ? (r() * 2 - 1) * .85 : 0; R.ey0 = big ? (r() * 2 - 1) * .6 : 0; R.saccades++; }
  if (R.target) { const a = aimAt(R, B, R.target); gx = clamp(wrap(a.yaw - j.yaw.x) / CG.EYE_YAW, -1, 1) + R.ex0 * .12; gy = clamp((a.pitch - j.pitch.x) / CG.EYE_PITCH, -1, 1) + R.ey0 * .12; } else { gx = R.ex0; gy = R.ey0; }
  if (R.low) { gx *= .3; gy = -.6; }
  j.ex.g = gx; j.ey.g = gy;
  R.blinkT -= dt; if (R.blinkT <= 0) { R.blinkT = 2.2 + r() * 3.5; R.blink = .16; R.blinks++; } if (R.blink > 0) R.blink -= dt;
  j.lid.g = R.blink > 0 ? 1 : R.low ? .62 : R.mood === 'puzzled' ? .3 : 0;
}
const DROOP = { neck: NECK_DROOP, stalk: STALK_DROOP, camera: CAM_DROOP };

/* ---------------- the battery (version 1's rule: under LOW it hangs, back over FULL it pops up) ---------------- */
function setCharge(R, c) {
  R.charge = c;
  if (!R.low && c < C.LOW) { R.low = true; start(R, 'droop', null, [Object.assign({ d: Infinity, manner: 'heavy' }, DROOP[R.kind])]); }
  else if (R.low && c >= C.FULL) { R.low = false; if (R.kind === 'neck') start(R, 'pop', null, [{ d: .55, sw: 0, lean: 0, elbow: .15, ext: .9, yaw: 0, pitch: .3, roll: 0, manner: 'pop' }, { d: .7, lean: UP.lean, elbow: UP.elbow, ext: UP.ext, pitch: 0, manner: 'lively' }]); else if (R.kind === 'camera') start(R, 'pop', null, [{ d: .5, h: .9, yaw: 0, pitch: .3, roll: 0, manner: 'pop' }, { d: .7, h: .5, pitch: 0, manner: 'lively' }]); else stalkPop(R); }
  return R;
}

/* ---------------- one small step ---------------- */
const lim = (R, k, v) => clamp(v, R.table[k][2], R.table[k][3]);
function aimAt(R, B, p) {   /* yaw against the body and pitch from the eye to a world point */
  const h = R.kind === 'neck' ? neckHeadAt(R, B) : R.kind === 'camera' ? camHeadAt(R, B) : stalkEyeAt(R, B), dx = p.x - h.x, dz = p.z - h.z, dy = p.y - h.y, r = Math.hypot(dx, dz);
  return { yaw: r < 1e-6 ? 0 : wrap(Math.atan2(dx, dz) - B.yaw), pitch: Math.atan2(dy, Math.max(r, 1e-6)), dist: r / (B.k || 1) };
}
function idle(R) {
  const r = R.rnd, side = r() < .5 ? -1 : 1; R.idleAt = R.t + C.IDLE_MIN + r() * (C.IDLE_MAX - C.IDLE_MIN); R.glances++; R.mood = 'idle'; R.ai = 0; R.at = 0;
  if (R.kind === 'camera') R.act = [{ d: 1.6 + r() * .8, h: 0, yaw: side * (.45 + r() * .75), pitch: -.05 - r() * .2, roll: 0, manner: 'calm' }, { d: 1.2, rest: true, manner: 'calm' }];   /* stowed: it turns its box, the pole stays down */
  else if (R.kind === 'neck') R.act = [{ d: 1.7 + r() * .8, lean: -.75 + r() * .2, elbow: 2.25 - r() * .35, yaw: side * (.5 + r() * .7), sw: side * .25, pitch: -.05 - r() * .2, roll: 0, manner: 'calm' }, { d: 1.3, rest: true, manner: 'calm' }];
  else R.act = [{ d: 1.6 + r() * 1.2, ext: .35 + r() * .5, sw: side * (.4 + r() * 1.2), tilt: -.2 + r() * .3, manner: 'calm' }, { d: 1.0 + r() * .6, sw: -side * r() * .8, manner: 'calm' }, { d: 1.2, rest: true, manner: 'calm' }];
}
function sub(R, dt, B) {
  R.t += dt; const j = R.j, T = R.table; let manner = R.low ? 'heavy' : 'calm', s = null;
  if (R.act) { R.at += dt; while (R.act && R.at >= R.act[R.ai].d) { R.at -= R.act[R.ai].d; R.ai++; if (R.ai >= R.act.length) { R.act = null; R.target = null; R.mood = R.low ? 'droop' : 'rest'; R.idleAt = Math.max(R.idleAt, R.t + C.IDLE_MIN * .6); } } }
  if (!R.act && !R.low && R.t >= R.idleAt) idle(R);
  if (R.act) s = R.act[R.ai]; else s = R.low ? DROOP[R.kind] : { rest: true };
  manner = s.manner || manner;
  if (s.rest) { for (const k in T) j[k].g = T[k][6]; R.gY = 0; R.gP = 0; R.wE = 0; }
  if (R.kind === 'neck') {
    for (const k of ['sw', 'lean', 'elbow', 'ext', 'roll']) if (s[k] !== undefined) j[k].g = s[k];
    if (s.yaw !== undefined) R.gY = s.yaw; if (s.pitch !== undefined) R.gP = s.pitch;
    if (s.look && R.target) { const a = aimAt(R, B, R.target); R.gY = a.yaw; R.gP = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); j.sw.g = a.yaw; if (s.reach) j.ext.g = clamp((a.dist - .55) / 1.1, .1, 1); }
    if (!R.room) { for (const k of STOW.neck) j[k].g = NECK_J[k][6]; R.gP = clamp(R.gP, -NO_ROOM_PITCH, NO_ROOM_PITCH); }   /* no headroom: the arm stays folded; only the head turns and nods a little */
    j.sw.g = lim(R, 'sw', j.sw.g);
    if (!s.rest) {   /* the wrist: the turn takes what the swivel has not yet swung, the nod takes out the lean of the arm, so the face keeps its line */
      const P = clamp(R.gP, -1.45, 1.0), d = clamp(wrap(R.gY - j.sw.x), -C.NECK_TURN_AIM, C.NECK_TURN_AIM), turn = Math.asin(clamp(Math.cos(P) * Math.sin(d), -1, 1)), phi = Math.atan2(-Math.sin(P), Math.cos(P) * Math.cos(d));
      j.turn.g = turn; j.wrist.g = phi - (j.lean.x + j.elbow.x);
    }
  } else if (R.kind === 'camera') {
    for (const k of ['h', 'yaw', 'pitch', 'roll']) if (s[k] !== undefined) j[k].g = s[k];
    if (s.look && R.target) { const a = aimAt(R, B, R.target); j.yaw.g = a.yaw; j.pitch.g = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); }
    if (!R.room) { j.h.g = 0; j.pitch.g = clamp(j.pitch.g, -NO_ROOM_PITCH, NO_ROOM_PITCH); }   /* no headroom: the pole stays down */
    camEye(R, B, dt);
  } else {
    for (const k of ['sw', 'tilt']) if (s[k] !== undefined) j[k].g = s[k]; if (s.ext !== undefined) R.wE = s.ext;   /* wE: how far out the act wants the telescope (kept, because the hinge may hold it back for a moment) */
    if (s.look && R.target) { const a = aimAt(R, B, R.target); j.sw.g = a.yaw; j.tilt.g = a.pitch; }
    let e = R.wE, sp = s.splay !== undefined ? s.splay : e > .01 ? SG.SPLAY : STALK_J.splay[6];   /* out at all means up at 45 degrees; in means folded flat */
    if (!R.room) { e = 0; sp = STALK_J.splay[6]; j.tilt.g = clamp(j.tilt.g, -NO_ROOM_PITCH, NO_ROOM_PITCH); }   /* no headroom: the stalk stays folded down; the eye still turns where it lies */
    if (sp > SG.GATE && j.ext.x > .1) sp = SG.GATE;            /* it does not fold flat until the telescope is in */
    if (j.splay.x > SG.GATE + .08) e = 0;                       /* and the telescope does not come out while it lies flat (it would poke out past the body) */
    j.ext.g = e; j.splay.g = sp;
  }
  R.manner = manner; const m = SPRING[manner] || SPRING.calm, slow = manner === 'heavy' ? .35 : 1;
  for (const k in T) { const q = j[k], d = T[k]; q.g = clamp(q.g, d[2], d[3]); const eye = R.kind === 'camera' && (k === 'ex' || k === 'ey' || k === 'lid'), hinge = R.kind === 'stalk' && k === 'splay', r = eye ? spring(q.x, q.v, q.g, 14 * d[5], .75, d[4], dt) : spring(q.x, q.v, q.g, m[0] * d[5], hinge ? Math.max(m[1], .7) : m[1], d[4] * slow, dt);   /* the fold hinge is firm: it does not swing past its 45 degrees */   /* the eye keeps its own quick time whatever the body's manner */ q.x = r[0]; q.v = r[1];
    if (q.x < d[0]) { q.x = d[0]; if (q.v < 0) q.v = 0; } if (q.x > d[1]) { q.x = d[1]; if (q.v > 0) q.v = 0; } }   /* the end stops */
}
/* one frame: small fixed steps inside, so a slow page moves the same way as a fast one */
function step(R, dt, body) { if (!(dt > 0)) return R; dt = Math.min(dt, .5); const B = body || BODY0, n = Math.ceil(dt / (1 / 120)), h = dt / n; for (let i = 0; i < n; i++) sub(R, h, B); return R; }
const settled = R => { for (const k in R.j) { if (R.kind === 'camera' && (k === 'ex' || k === 'ey' || k === 'lid')) continue;   /* the eye is never still */ const q = R.j[k]; if (Math.abs(q.v) > .012 || Math.abs(q.g - q.x) > .012) return false; } return true; };
const inLimits = R => { for (const k in R.j) { const q = R.j[k], d = R.table[k]; if (!(q.x >= d[0] - 1e-9 && q.x <= d[1] + 1e-9)) return false; } return true; };
const joints = R => { const o = {}; for (const k in R.j) o[k] = R.j[k].x; return o; };

const api = { SIZES, MOUNTS, PARTS, C, mountsOf, mountOf, partsList, fitState, addRobot, canFit, fit, unfit, fittedOf, fromFlag,
  createNeck, createStalk, createCamera, camHeadAt, camGaze, camLookAt, camPeer, camScan, camRefused, rest, track, setCharge, setHeadroom, stowed, step, settled, inLimits, joints, wrap,
  neckChain, neckHeadAt, neckGaze, floorAhead, neckLookAt, neckPeer, neckScan, neckFloor, neckRefused,
  OUTLINE, ownHeadShown, eyesOf, styleFlag, stalkAxis, stalkReach, stalkEyeAt, stalkGaze, stalkPop, stalkLookAt, stalkPeer, stalkScan, stalkRefused, stalkRetract };
root.LI_MOUNTS_MODEL = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
