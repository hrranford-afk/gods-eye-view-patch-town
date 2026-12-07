#!/usr/bin/env node
/* L10 SHOTS checker. Run from games/living-islands:  node orders/jobs/L10/check.js
   DO NOT EDIT. Tests film/shot_score.js against orders/jobs/L10/README.md with its own shots
   (designed ones and a fixed-seed random set). Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const L = require('../lib.js');
const H = L.harness('L10 SHOTS');
const M = L.load(H, 'film/shot_score.js', ['score', 'project']);
if (!M) H.finish();
const RAD = Math.PI / 180, HOLD = { wide: 4, close: 2, orbit: 6 };

/* ---------- oracle ---------- */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function axes(c) { const y = c.yaw_deg * RAD, p = c.pitch_deg * RAD; const f = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], r = [Math.cos(y), 0, -Math.sin(y)]; return { f, r, u: cross(f, r) }; }
function oProject(c, p) { const A = axes(c), d = sub(p, c.pos), z = dot(d, A.f), x = dot(d, A.r), y = dot(d, A.u), tV = Math.tan(c.fov_deg * RAD / 2), tH = tV * c.aspect;
  return { u: 0.5 + 0.5 * x / (z * tH), v: 0.5 - 0.5 * y / (z * tV), in_front: z > 0.01 }; }
const corners = b => { const o = []; for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) o.push([x, y, z]); return o; };
const centre = b => [0, 1, 2].map(i => (b.min[i] + b.max[i]) / 2);
const inside = (p, b) => [0, 1, 2].every(i => p[i] >= b.min[i] && p[i] <= b.max[i]);
function segHits(a, c, b) { let t0 = 0, t1 = 1; const d = sub(c, a);
  for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-12) { if (a[i] < b.min[i] || a[i] > b.max[i]) return false; continue; }
    let ta = (b.min[i] - a[i]) / d[i], tb = (b.max[i] - a[i]) / d[i]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false; }
  return true; }
function oScore(s) {
  const c = s.camera, sb = s.subject, A = axes(c);
  const pc = corners(sb).map(p => oProject(c, p)), cen = centre(sb), pcen = oProject(c, cen);
  const in_frame = pc.every(q => q.in_front && q.u >= 0 && q.u <= 1 && q.v >= 0 && q.v <= 1);
  const clear = !s.obstacles.some(o => inside(c.pos, o) || segHits(c.pos, cen, o));
  const hold = s.hold_s >= HOLD[s.type];
  const h = Math.max(...pc.map(q => q.v)) - Math.min(...pc.map(q => q.v));
  let type;
  if (s.type === 'wide') type = h <= 0.35; else if (s.type === 'close') type = h >= 0.5;
  else { const to = sub(cen, c.pos), len = Math.hypot(...to); const ang = Math.acos(Math.max(-1, Math.min(1, dot(A.f, to) / len))) / RAD; type = Math.abs(s.orbit_deg_s) >= 5 && Math.abs(s.orbit_deg_s) <= 30 && ang <= 10; }
  let d = Infinity; for (const a of [1 / 3, 2 / 3]) for (const b of [1 / 3, 2 / 3]) d = Math.min(d, Math.hypot(pcen.u - a, pcen.v - b));
  const thirds = Math.max(0, 1 - d / 0.25);
  let lead = 1; if (typeof sb.facing_deg === 'number') { const fd = [Math.sin(sb.facing_deg * RAD), 0, Math.cos(sb.facing_deg * RAD)], sd = dot(fd, A.r); if (Math.abs(sd) >= 0.2) lead = sd > 0 ? (pcen.u <= 0.5 ? 1 : 0) : (pcen.u >= 0.5 ? 1 : 0); }
  const a = Math.abs(c.roll_deg), horizon = a <= 2 ? 1 : a >= 10 ? 0 : (10 - a) / 8;
  const gates = in_frame && clear && hold && type;
  return { total: gates ? Math.round(100 * (0.4 * thirds + 0.3 * lead + 0.3 * horizon)) : 0, parts: { in_frame, clear, hold, type, thirds, lead, horizon } };
}
function same(r, w, label) {
  if (!L.accepted(r) || !r.parts) return H.check(false, label + ': score() should return { ok: true, total, parts, why } (got ' + JSON.stringify(r).slice(0, 120) + ')');
  for (const k of ['in_frame', 'clear', 'hold', 'type']) if (r.parts[k] !== w.parts[k]) return H.check(false, label + ': parts.' + k + ' should be ' + w.parts[k]);
  for (const k of ['thirds', 'lead', 'horizon']) if (!L.near(r.parts[k], w.parts[k], 1e-6)) return H.check(false, label + ': parts.' + k + ' should be ' + w.parts[k].toFixed(6) + ', is ' + r.parts[k]);
  if (r.total !== w.total) return H.check(false, label + ': total should be ' + w.total + ', is ' + r.total);
  if (!Array.isArray(r.why) || (w.total === 0 && !(w.parts.in_frame && w.parts.clear && w.parts.hold && w.parts.type) && !(r.why.length > 0 && r.why.every(x => typeof x === 'string' && x.length > 3)))) return H.check(false, label + ': why must list, in words, each gate that failed');
  return true;
}
const aim = (pos, target, extra) => { const d = sub(target, pos); return Object.assign({ pos, yaw_deg: Math.atan2(d[0], d[2]) / RAD, pitch_deg: Math.atan2(d[1], Math.hypot(d[0], d[2])) / RAD, roll_deg: 0, fov_deg: 50, aspect: 16 / 9 }, extra || {}); };
function shot(o) { return Object.assign({ type: 'wide', subject: { min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] }, obstacles: [], hold_s: 5 }, o); }
function t(sh, label) { const r = M.score(sh); return same(r, oScore(sh), label); }

H.part('numbers and project', () => {
  H.check(M.MIN_HOLD_S && M.MIN_HOLD_S.wide === 4 && M.MIN_HOLD_S.close === 2 && M.MIN_HOLD_S.orbit === 6, 'MIN_HOLD_S wide 4, close 2, orbit 6');
  const R = L.rng(1010); let good = true;
  for (let i = 0; i < 500 && good; i++) {
    const c = { pos: [R.range(-20, 20), R.range(0, 10), R.range(-20, 20)], yaw_deg: R.range(-180, 180), pitch_deg: R.range(-60, 60), roll_deg: R.range(-20, 20), fov_deg: R.range(10, 120), aspect: R.range(0.5, 3) };
    const p = [R.range(-20, 20), R.range(-5, 10), R.range(-20, 20)], w = oProject(c, p), g = M.project(c, p);
    if (!g || g.in_front !== w.in_front || (w.in_front && (!L.near(g.u, w.u, 1e-6 * Math.max(1, Math.abs(w.u))) || !L.near(g.v, w.v, 1e-6 * Math.max(1, Math.abs(w.v)))))) good = H.check(false, 'project() case ' + i + ' should be ' + JSON.stringify(w) + ', is ' + JSON.stringify(g));
  }
  if (good) H.check(true, 'project() matches the README on 500 fixed-seed random cameras and points');
});

H.part('designed shots', () => {
  const S = [0, 0.5, 0];
  const good = shot({ camera: aim([0, 1.5, -12], S) });
  t(good, 'a plain wide shot');
  H.check(M.score(good).total > 0, 'a plain wide shot that passes every gate scores above 0');
  t(shot({ camera: aim([0, 1.5, -12], S), obstacles: [{ min: [-1, 0, -6], max: [1, 3, -5] }] }), 'a wall between camera and subject');
  H.check(M.score(shot({ camera: aim([0, 1.5, -12], S), obstacles: [{ min: [-1, 0, -6], max: [1, 3, -5] }] })).total === 0, 'a wall in the way scores 0');
  t(shot({ camera: aim([0, 1.5, -12], S), obstacles: [{ min: [-1, 0, -13], max: [1, 3, -11] }] }), 'camera inside a rock');
  t(shot({ camera: aim([0, 1.5, -12], S), obstacles: [{ min: [3, 0, -6], max: [5, 3, -5] }] }), 'a rock off to the side does not block');
  t(shot({ camera: aim([0, 1.5, -12], S, { roll_deg: 15 }) }), 'horizon tilted 15 degrees');
  t(shot({ camera: aim([0, 1.5, -12], S, { roll_deg: 6 }) }), 'horizon tilted 6 degrees');
  t(shot({ camera: aim([0, 1.5, -12], S), hold_s: 3 }), 'wide held only 3 s');
  t(shot({ camera: aim([0, 1.5, -1.5], S) }), 'too close for a wide');
  t(shot({ type: 'close', camera: aim([0, 0.8, -1.8], S), hold_s: 2 }), 'a close-up');
  t(shot({ type: 'close', camera: aim([0, 1.5, -12], S), hold_s: 2 }), 'a close-up from too far');
  t(shot({ camera: aim([0, 1.5, -12], [4, 0.5, 0]) }), 'subject out of frame');
  t(shot({ camera: aim([0, 1.5, 12], [0, 0.5, 30]) }), 'subject behind the camera');
  t(shot({ type: 'orbit', camera: aim([8, 2, 0], S), orbit_deg_s: 12, hold_s: 7 }), 'an orbit');
  t(shot({ type: 'orbit', camera: aim([8, 2, 0], S), orbit_deg_s: 50, hold_s: 7 }), 'an orbit too fast');
  t(shot({ type: 'orbit', camera: aim([8, 2, 0], [0, 0.5, 1.2]), orbit_deg_s: 12, hold_s: 7 }), 'an orbit not looking at the subject');
  t(shot({ camera: aim([0, 1.5, -12], [1.4, 1.1, 0]) }), 'subject on a thirds point');
  for (const f of [90, -90, 0, 180, 30]) t(shot({ camera: aim([0, 1.5, -12], [-1.3, 0.5, 0]), subject: { min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5], facing_deg: f } }), 'lead room, facing ' + f);
  const bad = [shot({ type: 'pan', camera: aim([0, 1, -9], S) }), shot({ camera: aim([0, 1, -9], S, { fov_deg: 5 }) }), shot({ camera: aim([0, 1, -9], S, { aspect: 4 }) }),
    shot({ camera: aim([0, 1, -9], S), subject: { min: [1, 0, 0], max: [0, 1, 1] } }), shot({ camera: aim([0, 1, -9], S), hold_s: -1 }), shot({ camera: aim([0, 1, -9], S), obstacles: null }),
    shot({ camera: Object.assign(aim([0, 1, -9], S), { pos: [0, NaN, 1] }) }), shot({ type: 'orbit', camera: aim([0, 1, -9], S) }), shot({ camera: aim([0, 1, -9], S), subject: { min: [0, 0, 0], max: [1, 1, 1], facing_deg: 'east' } }),
    shot({ camera: Object.assign(aim([0, 1, -9], S), { yaw_deg: Infinity }) }), null];
  bad.forEach((b, i) => { let r; try { r = M.score(b); } catch (e) { r = null; } H.check(L.refused(r), 'refuses bad shot #' + i); });
});

H.part('random', () => {
  const R = L.rng(55001); let good = true, high = 0, zero = 0;
  for (let i = 0; i < 3000 && good; i++) {
    const sz = [R.range(0.2, 3), R.range(0.2, 3), R.range(0.2, 3)], base = [R.range(-30, 30), R.range(0, 5), R.range(-30, 30)];
    const subject = { min: base, max: base.map((v, k) => v + sz[k]) }; if (R() < 0.6) subject.facing_deg = R.range(-180, 180);
    const cen = centre(subject), dist = R.range(1, 40), ang = R.range(-Math.PI, Math.PI);
    const pos = [cen[0] + Math.sin(ang) * dist, R.range(0.2, 15), cen[2] + Math.cos(ang) * dist];
    const off = [R.range(-1, 1) * dist * 0.25, R.range(-1, 1) * dist * 0.2, R.range(-1, 1) * dist * 0.25];
    const camera = aim(pos, [cen[0] + off[0], cen[1] + off[1], cen[2] + off[2]], { roll_deg: R() < 0.5 ? 0 : R.range(-14, 14), fov_deg: R.range(20, 90), aspect: R.pick([16 / 9, 4 / 3, 1, 2.35]) });
    const obstacles = []; for (let k = R.int(0, 4); k > 0; k--) { const m = [cen[0] + R.range(-25, 25), 0, cen[2] + R.range(-25, 25)]; obstacles.push({ min: m, max: [m[0] + R.range(0.3, 5), R.range(0.5, 6), m[2] + R.range(0.3, 5)] }); }
    const type = R.pick(['wide', 'close', 'orbit']), sh = { type, camera, subject, obstacles, hold_s: R.pick([1, 2, 3, 4, 5, 6, 8]) };
    if (type === 'orbit') sh.orbit_deg_s = R.pick([-40, -20, -5, 3, 10, 30, 31]);
    const w = oScore(sh); if (w.total >= 60) high++; if (w.total === 0) zero++;
    if (!same(M.score(sh), w, 'random shot ' + i)) good = false;
  }
  if (good) H.check(true, '3000 fixed-seed random shots score exactly as the README says');
  H.check(high > 30 && zero > 300, 'checker self-test: the random set holds good and bad shots (' + high + ' good, ' + zero + ' zero)');
});

H.part('own tests', () => L.ownTests(H, 'film/tests/test_shots.js', 'film/shot_score.js', 40));
H.finish();
