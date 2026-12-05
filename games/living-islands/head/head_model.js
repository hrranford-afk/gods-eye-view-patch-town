/* THE ROLLER'S TELESCOPIC HEAD, the pure model (no THREE, no page: runs under node, tests in head/tests/test_head.js).
   Owner, 5 December: "his little head was like telescopic and he could look around a bit like the arm does ... go up and down. It could be quite exaggerated, it could look really funny and cute."
   STATE   height 0..1 (0 = neck right down, 1 = all three tubes out), yaw (radians, 0 = the body's own forward, positive = toward the body's +x side),
           pitch (radians, negative = looking down), roll (the puzzled tilt), target (a world point or null), mood (a word for what it is doing).
   INPUT   lookAt(point), peer(point), scan(), refused(point), setCharge(c), setFloor(h), rest(), and step(dt, body) with body = { x, y, z, yaw, base, travel }
           (where the body stands, its heading, the height of the neck's root over the body's origin and the neck's full travel, all in metres).
   MOTION  each of the four numbers is a damped spring toward its goal: under-damped when something happens (it overshoots and settles: the funny part), calm and slow when idle,
           heavy and slow on a low battery. Every number has a hard limit and a speed limit. The view reads the model; the model never reads the view. Time is the caller's dt only.
   An ACT is a short list of timed steps (rise, swing, peer ...). A new act replaces the one running. With nothing to do the head rests low and, now and then, has a slow look round. */
(function (root) {
'use strict';
const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const C = {
  H_MIN: 0, H_MAX: 1, GOAL_H_MAX: .9,          /* goals stop short of the end stop so the overshoot has somewhere to go */
  YAW_MAX: 2.7, GOAL_YAW_MAX: 2.45,            /* it cannot turn right round: behind it, it looks over the nearer shoulder */
  PITCH_MIN: -1.15, PITCH_MAX: .7, GOAL_PITCH_MIN: -1.0, GOAL_PITCH_MAX: .55,
  ROLL_MAX: .6, DIP0: .3, DIP1: 2.4,           /* how far down it may look with the neck right in, and how much more per unit of height */
  V_H: 2.6, V_YAW: 7, V_PITCH: 6, V_ROLL: 5,   /* speed limits: neck travels per second, radians per second */
  REST_H: .1,
  LOW: .28, FULL: .5,                           /* droops under LOW; pops up when the charge is back over FULL */
  IDLE_MIN: 7, IDLE_MAX: 15,                    /* seconds between idle glances */
  /* spring: [natural frequency rad/s, damping ratio] per manner */
  SPRING: { lively: [11, .32], calm: [3.2, .85], heavy: [2.2, 1.0], pop: [13, .22] }
};
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function create(o) {
  o = o || {};
  return { height: C.REST_H, yaw: 0, pitch: 0, roll: 0, vh: 0, vy: 0, vp: 0, vr: 0, gh: C.REST_H, gy: 0, gp: 0, gr: 0, target: null, mood: 'rest', manner: 'calm',
    act: null, ai: 0, at: 0, t: 0, charge: 1, low: false, floor: 0, idleAt: C.IDLE_MIN, rnd: rng(o.seed || 7), acts: 0, glances: 0, log: [] };
}
const pt = p => p ? { x: +p.x, y: +p.y || 0, z: +p.z } : null;
/* an act: steps of { d: seconds (Infinity = until replaced), h, yaw, pitch, roll, look: true = aim at the target, manner } ; a number left out keeps its goal */
function start(M, mood, target, steps) { if (M.low && mood !== 'droop' && mood !== 'pop') steps = steps.map(s => Object.assign({}, s, { h: Math.min(s.h === undefined ? 1 : s.h, .16), manner: 'heavy' }));   /* flat battery: it still turns to look, but it does not get up */
  M.act = steps; M.ai = 0; M.at = 0; M.mood = mood; M.target = pt(target); M.acts++; if (M.log.length < 40) M.log.push({ t: +M.t.toFixed(2), mood }); return M; }
/* look at a world point: up a little, swing, hold it for a while, then rest */
function lookAt(M, p, o) { o = o || {}; return start(M, o.mood || 'look', p, [{ d: o.hold === undefined ? 2.6 : o.hold, h: o.h === undefined ? .55 : o.h, look: true, manner: 'lively' }]); }
/* keep looking at a moving point without starting again (the tool as it works) */
function track(M, p) { if (M.target && p) { M.target.x = +p.x; M.target.y = +p.y || 0; M.target.z = +p.z; } return M; }
/* before a grip: rise, THEN swing to the piece, THEN lean down and peer at it, and stay on it until told otherwise */
function peer(M, p) { return start(M, 'peer', p, [{ d: .32, h: .9, manner: 'lively' }, { d: .45, h: .9, look: true, pitchK: .35, manner: 'lively' }, { d: Infinity, h: .62, look: true, manner: 'lively' }]); }
/* before setting off: neck up, a look left, a look right, then forward */
function scan(M) { return start(M, 'scan', null, [{ d: .3, h: .85, yaw: 0, pitch: 0, roll: 0, manner: 'lively' }, { d: .55, h: .85, yaw: 1.25, pitch: -.12, manner: 'lively' }, { d: .7, h: .85, yaw: -1.25, pitch: -.12, manner: 'lively' }, { d: .4, h: .7, yaw: 0, pitch: 0, manner: 'lively' }]); }
/* a refused grip: pulls back and tilts (what?), then comes in closer from the other side for a second look */
function refused(M, p) { const tg = p || M.target; return start(M, 'puzzled', tg, [{ d: .7, h: .82, look: !!tg, pitchK: .6, roll: .5, manner: 'lively' }, { d: 1.1, h: .42, look: !!tg, roll: -.34, manner: 'lively' }, { d: .5, h: .62, look: !!tg, roll: 0, manner: 'lively' }]); }
function rest(M) { M.act = null; M.target = null; M.mood = M.low ? 'droop' : 'rest'; M.idleAt = Math.max(M.idleAt, M.t + C.IDLE_MIN * .6); return M; }
/* the battery, 0..1. Under LOW the neck sinks and the head hangs; back over FULL it pops up */
function setCharge(M, c) {
  M.charge = c;
  if (!M.low && c < C.LOW) { M.low = true; start(M, 'droop', null, [{ d: Infinity, h: 0, yaw: 0, pitch: -.95, roll: .16, manner: 'heavy' }]); }
  else if (M.low && c >= C.FULL) { M.low = false; start(M, 'pop', null, [{ d: .5, h: .9, yaw: 0, pitch: .3, roll: 0, manner: 'pop' }, { d: .7, h: .6, pitch: 0, manner: 'lively' }]); }
  return M;
}
/* the lowest the neck may go just now (the boom is out over the back: the head keeps above it) */
/* is there clear room above? (not when parked in its bay or under a roof): with none the neck stays right down, whatever is asked; the head still turns */
function setRoom(M, clear) { M.room = clear !== false; return M; }
function setFloor(M, h) { M.floor = clamp(h || 0, 0, .8); return M; }
/* where the head is in the world for a body (the neck stands straight up from its root) */
function headAt(M, B) { return { x: B.x, y: B.y + B.base + M.height * B.travel, z: B.z }; }
/* the yaw and pitch that point the face from the head at a world point, in the body's frame, inside the goal limits */
function aim(M, B, p) {
  const h = headAt(M, B), dx = p.x - h.x, dz = p.z - h.z, dy = p.y - h.y, r = Math.hypot(dx, dz);
  const yaw = r < 1e-6 ? 0 : wrap(Math.atan2(dx, dz) - B.yaw);
  return { yaw: clamp(yaw, -C.GOAL_YAW_MAX, C.GOAL_YAW_MAX), pitch: clamp(Math.atan2(dy, Math.max(r, 1e-6)), C.GOAL_PITCH_MIN, C.GOAL_PITCH_MAX), far: Math.abs(yaw) > C.GOAL_YAW_MAX };
}
function spring(x, v, g, w, z, vmax, dt) { v += (w * w * (g - x) - 2 * z * w * v) * dt; v = clamp(v, -vmax, vmax); return [x + v * dt, v]; }
const BODY0 = { x: 0, y: 0, z: 0, yaw: 0, base: 1, travel: 1 };
function sub(M, dt, B) {
  M.t += dt;
  /* the act: which step, what goals */
  let manner = M.low ? 'heavy' : 'calm';
  if (M.act) {
    M.at += dt; while (M.act && M.at >= M.act[M.ai].d) { M.at -= M.act[M.ai].d; M.ai++; if (M.ai >= M.act.length) { M.act = null; M.target = null; M.mood = M.low ? 'droop' : 'rest'; M.idleAt = Math.max(M.idleAt, M.t + C.IDLE_MIN * .6); } }
  }
  if (M.act) {
    const s = M.act[M.ai]; manner = s.manner || manner;
    if (s.h !== undefined) M.gh = s.h; if (s.yaw !== undefined) M.gy = s.yaw; if (s.pitch !== undefined) M.gp = s.pitch; if (s.roll !== undefined) M.gr = s.roll;
    if (s.look && M.target) { const a = aim(M, B, M.target); M.gy = a.yaw; M.gp = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); }
  } else if (M.low) { M.gh = 0; M.gy = 0; M.gp = -.95; M.gr = .16; }
  else {
    /* idle: rest low; now and then one slow glance to a side, then back */
    if (M.t >= M.idleAt) { const r = M.rnd, side = r() < .5 ? -1 : 1; M.idleAt = M.t + C.IDLE_MIN + r() * (C.IDLE_MAX - C.IDLE_MIN); M.glances++;
      M.act = [{ d: 1.6 + r() * .8, h: .22 + r() * .25, yaw: side * (.45 + r() * .75), pitch: -.05 - r() * .2, roll: 0, manner: 'calm' }, { d: 1.2, h: C.REST_H, yaw: 0, pitch: 0, manner: 'calm' }]; M.ai = 0; M.at = 0; M.mood = 'idle'; }
    else { M.gh = C.REST_H; M.gy = 0; M.gp = 0; M.gr = 0; }
  }
  M.manner = manner;
  M.gh = clamp(Math.max(M.gh, M.floor), C.H_MIN, C.GOAL_H_MAX); M.gy = clamp(M.gy, -C.GOAL_YAW_MAX, C.GOAL_YAW_MAX); M.gp = clamp(M.gp, C.GOAL_PITCH_MIN, C.GOAL_PITCH_MAX); M.gr = clamp(M.gr, -C.ROLL_MAX, C.ROLL_MAX);
  if (M.room === false) { M.gh = 0; M.gp = clamp(M.gp, -.35, .35); }
  const k = C.SPRING[manner] || C.SPRING.calm, w = k[0], z = k[1], slow = manner === 'heavy' ? .35 : 1; let q;
  q = spring(M.height, M.vh, M.gh, w, z, C.V_H * slow, dt); M.height = q[0]; M.vh = q[1];
  q = spring(M.yaw, M.vy, M.gy, w, z, C.V_YAW * slow, dt); M.yaw = q[0]; M.vy = q[1];
  q = spring(M.pitch, M.vp, M.gp, w, z, C.V_PITCH * slow, dt); M.pitch = q[0]; M.vp = q[1];
  q = spring(M.roll, M.vr, M.gr, w, z, C.V_ROLL * slow, dt); M.roll = q[0]; M.vr = q[1];
  /* the end stops: a number that reaches its limit stops there */
  const lo = Math.max(C.H_MIN, M.floor > 0 ? M.floor * .85 : 0);
  if (M.height < lo) { M.height = lo; if (M.vh < 0) M.vh = 0; } if (M.height > C.H_MAX) { M.height = C.H_MAX; if (M.vh > 0) M.vh = 0; }
  if (M.yaw < -C.YAW_MAX) { M.yaw = -C.YAW_MAX; if (M.vy < 0) M.vy = 0; } if (M.yaw > C.YAW_MAX) { M.yaw = C.YAW_MAX; if (M.vy > 0) M.vy = 0; }
  { const pm = Math.max(C.PITCH_MIN, -(C.DIP0 + C.DIP1 * M.height)); if (M.pitch < pm) { M.pitch = pm; if (M.vp < 0) M.vp = 0; } }   /* right down on the body the head cannot hang far: the drum is under its chin */
  if (M.pitch > C.PITCH_MAX) { M.pitch = C.PITCH_MAX; if (M.vp > 0) M.vp = 0; }
  M.roll = clamp(M.roll, -C.ROLL_MAX, C.ROLL_MAX);
}
/* one frame: small fixed steps inside, so a slow page moves the same way as a fast one */
function step(M, dt, body) { if (!(dt > 0)) return M; dt = Math.min(dt, .5); const B = body || BODY0, n = Math.ceil(dt / (1 / 120)), h = dt / n; for (let i = 0; i < n; i++) sub(M, h, B); return M; }
/* the three tubes: how far the top of each stands over the neck's root, for a height (each tube carries a third of the travel) */
function tubes(M, travel) { const e = M.height * travel; return [e / 3, 2 * e / 3, e]; }
/* is it still? (for tests and for a view that wants to skip work) */
const settled = M => Math.abs(M.vh) < .01 && Math.abs(M.vy) < .01 && Math.abs(M.vp) < .01 && Math.abs(M.vr) < .01 && Math.abs(M.gh - M.height) < .01 && Math.abs(M.gy - M.yaw) < .01 && Math.abs(M.gp - M.pitch) < .01;
const api = { C, create, lookAt, track, peer, scan, refused, rest, setCharge, setRoom, setFloor, step, aim, headAt, tubes, settled, wrap, spring, rng };   /* spring and rng are shared with head/mounts_model.js */
root.LI_HEAD_MODEL = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
