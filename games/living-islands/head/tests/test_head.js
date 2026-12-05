// Tests for the roller's telescopic head, the pure model (head/head_model.js).
// Run: node head/tests/test_head.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const M = require('../head_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const C = M.C, near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? .02 : e), f = v => v.toFixed(3);
const B = { x: 10, y: 2, z: -4, yaw: 0, base: 1.4, travel: 1.5 };
const run = (h, s, body, each) => { const dt = 1 / 30; for (let t = 0; t < s; t += dt) { M.step(h, dt, body || B); if (each) each(h); } return h; };
const inLimits = h => h.height >= C.H_MIN - 1e-9 && h.height <= C.H_MAX + 1e-9 && Math.abs(h.yaw) <= C.YAW_MAX + 1e-9 && h.pitch >= C.PITCH_MIN - 1e-9 && h.pitch <= C.PITCH_MAX + 1e-9 && Math.abs(h.roll) <= C.ROLL_MAX + 1e-9;

/* 1 a fresh head rests low, looks forward, and stays inside its limits */
{ const h = M.create(); ok(h.height === C.REST_H && h.yaw === 0 && h.pitch === 0 && h.mood === 'rest' && h.target === null, '1 a fresh head rests low and looks forward'); run(h, 2); ok(M.settled(h) && near(h.height, C.REST_H), '1 left alone for 2 s it is still at rest (' + f(h.height) + ')'); }

/* 2 lookAt: yaw and pitch for points in front, behind, left, right, below, above (body heading 0: forward is +z, the +x side is yaw +) */
{ const at = (p, body) => { const h = M.create(); M.lookAt(h, p, { hold: 60 }); run(h, 3, body); return h; }, hy = B.y + B.base + .55 * B.travel;
  let h = at({ x: 10, y: hy, z: 6 }); ok(near(h.yaw, 0) && near(h.pitch, 0), '2 a point straight ahead at head height: yaw 0, pitch 0 (' + f(h.yaw) + ', ' + f(h.pitch) + ')');
  h = at({ x: 20, y: hy, z: -4 }); ok(near(h.yaw, Math.PI / 2), '2 a point on the +x side: yaw +90 degrees (' + f(h.yaw) + ')');
  h = at({ x: 0, y: hy, z: -4 }); ok(near(h.yaw, -Math.PI / 2), '2 a point on the -x side: yaw -90 degrees (' + f(h.yaw) + ')');
  h = at({ x: 10.5, y: hy, z: -14 }); ok(near(h.yaw, C.GOAL_YAW_MAX) && h.yaw > 0, '2 a point behind, a little to +x: it looks over the +x shoulder as far as the neck turns (' + f(h.yaw) + ')');
  h = at({ x: 9.5, y: hy, z: -14 }); ok(near(h.yaw, -C.GOAL_YAW_MAX), '2 a point behind, a little to -x: over the -x shoulder (' + f(h.yaw) + ')');
  h = at({ x: 10, y: B.y, z: -2 }); { const want = Math.atan2(B.y - hy, 2); ok(h.pitch < -.5 && near(h.pitch, Math.max(want, C.GOAL_PITCH_MIN)), '2 a point on the ground 2 m ahead: it looks down (' + f(h.pitch) + ', the true angle is ' + f(want) + ', the limit ' + C.GOAL_PITCH_MIN + ')'); }
  h = at({ x: 10, y: hy + 3, z: 2 }); ok(h.pitch > .3 && h.pitch <= C.PITCH_MAX, '2 a point above: it looks up, inside its limit (' + f(h.pitch) + ')');
  h = at({ x: 10, y: hy, z: 6 }, Object.assign({}, B, { yaw: Math.PI / 2 })); ok(near(h.yaw, -Math.PI / 2), '2 the body turned a quarter turn: the same point is now at yaw -90 (the yaw is in the body frame) (' + f(h.yaw) + ')');
  ok(h.target && h.mood === 'look', '2 the state names its target and mood (' + h.mood + ')'); }

/* 3 easing: it overshoots (springy) and then settles on the goal */
{ const h = M.create(); M.lookAt(h, { x: 20, y: B.y + B.base + .55 * B.travel, z: -4 }, { hold: 60 }); let maxY = 0, maxH = 0, t90 = null, t = 0; run(h, 3, B, q => { t += 1 / 30; maxY = Math.max(maxY, q.yaw); maxH = Math.max(maxH, q.height); if (t90 === null && q.yaw > .9 * Math.PI / 2) t90 = t; });
  ok(maxY > Math.PI / 2 + .08, '3 the swing overshoots its goal (peak ' + f(maxY) + ' against ' + f(Math.PI / 2) + ')'); ok(maxH > .55 + .03, '3 the rise overshoots too (peak ' + f(maxH) + ' against 0.55)');
  ok(M.settled(h) && near(h.yaw, Math.PI / 2, .01) && near(h.height, .55, .01), '3 after 3 s it has settled on the goal (yaw ' + f(h.yaw) + ', height ' + f(h.height) + ')'); ok(t90 !== null && t90 < .6, '3 it gets there quickly: 90 percent of the turn in ' + (t90 || 9).toFixed(2) + ' s');
  const a = M.create(), b = M.create(); M.lookAt(a, { x: 20, y: 3, z: 0 }, { hold: 9 }); M.lookAt(b, { x: 20, y: 3, z: 0 }, { hold: 9 }); for (let i = 0; i < 20; i++) M.step(a, .1, B); for (let i = 0; i < 200; i++) M.step(b, .01, B); ok(near(a.yaw, b.yaw, .01) && near(a.height, b.height, .01), '3 a slow page (10 frames a second) ends where a fast one does (' + f(a.yaw) + ' and ' + f(b.yaw) + ')'); }

/* 4 limits: height, yaw, pitch and speed, whatever is asked */
{ const h = M.create(); let bad = 0, vmax = [0, 0, 0], prev = null; const watch = q => { if (!inLimits(q)) bad++; if (prev) { vmax[0] = Math.max(vmax[0], Math.abs(q.height - prev[0]) * 30); vmax[1] = Math.max(vmax[1], Math.abs(q.yaw - prev[1]) * 30); vmax[2] = Math.max(vmax[2], Math.abs(q.pitch - prev[2]) * 30); } prev = [q.height, q.yaw, q.pitch]; };
  const pts = [{ x: 10, y: 80, z: -4.1 }, { x: 10, y: -80, z: -4.1 }, { x: 10.01, y: 2, z: -90 }, { x: -90, y: 2, z: -4 }, { x: 10, y: 3.4, z: -4 }];
  for (let i = 0; i < 40; i++) { const k = i % 6; if (k === 0) M.lookAt(h, pts[i % pts.length], { h: 5 }); else if (k === 1) M.peer(h, pts[(i + 1) % pts.length]); else if (k === 2) M.scan(h); else if (k === 3) M.refused(h, pts[(i + 2) % pts.length]); else if (k === 4) M.setCharge(h, i % 8 < 4 ? .05 : .9); else M.rest(h); run(h, .35 + (i % 5) * .3, Object.assign({}, B, { yaw: i * 1.3 }), watch); }
  ok(bad === 0, '4 height, yaw, pitch and roll never leave their limits through 40 mixed orders (' + bad + ' bad steps)');
  ok(vmax[0] <= C.V_H + .01 && vmax[1] <= C.V_YAW + .01 && vmax[2] <= C.V_PITCH + .01, '4 the speeds never pass their limits (height ' + vmax[0].toFixed(2) + ' of ' + C.V_H + ', yaw ' + vmax[1].toFixed(2) + ' of ' + C.V_YAW + ', pitch ' + vmax[2].toFixed(2) + ' of ' + C.V_PITCH + ')');
  const g = M.create(); M.lookAt(g, { x: 10, y: 9, z: 0 }, { h: 7, hold: 60 }); run(g, 3); ok(g.height <= C.H_MAX && near(g.height, C.GOAL_H_MAX), '4 asked for a height of 7 it stops at the top of its travel (' + f(g.height) + ')');
  M.setFloor(g, .4); M.rest(g); run(g, 4); ok(g.height >= .4 * .85 - 1e-6 && near(g.height, .4, .03), '4 with the boom out (a floor of 0.4) the head does not come down onto it (' + f(g.height) + ')'); M.setFloor(g, 0); run(g, 4); ok(near(g.height, C.REST_H, .03), '4 and comes down again when the boom is away (' + f(g.height) + ')'); }

/* 5 before a grip: it rises first, then swings, then leans down; and it stays on the piece */
{ const h = M.create(), piece = { x: 12.2, y: B.y + .1, z: -4 }; M.peer(h, piece); let tUp = null, tYaw = null, tDown = null, t = 0; run(h, 4, B, q => { t += 1 / 30; if (tUp === null && q.height > .6) tUp = t; if (tYaw === null && q.yaw > 1.2) tYaw = t; if (tDown === null && q.pitch < -.6) tDown = t; });
  ok(tUp !== null && tYaw !== null && tDown !== null && tUp < tYaw && tYaw < tDown, '5 peer: up at ' + (tUp || 9).toFixed(2) + ' s, swung at ' + (tYaw || 9).toFixed(2) + ' s, leaning down at ' + (tDown || 9).toFixed(2) + ' s: in that order');
  ok(tDown < 1.5, '5 the whole look takes ' + (tDown || 9).toFixed(2) + ' s (under 1.5)'); ok(h.mood === 'peer' && near(h.yaw, Math.PI / 2, .03) && h.pitch < -.6, '5 4 s later it is still peering at the piece (' + h.mood + ', yaw ' + f(h.yaw) + ', pitch ' + f(h.pitch) + ')');
  M.track(h, { x: 10, y: B.y + .1, z: -1.5 }); run(h, 2); ok(near(h.yaw, 0, .03) && h.mood === 'peer', '5 track: the point moved in front of it and the head followed without starting again (yaw ' + f(h.yaw) + ')');
  M.rest(h); run(h, 2.5); ok(near(h.height, C.REST_H, .02) && near(h.yaw, 0, .02) && h.mood === 'rest', '5 rest: back down, looking forward'); }

/* 6 before setting off: up, left, right, forward, and it ends by itself */
{ const h = M.create(); M.scan(h); let maxY = 0, minY = 0, tL = null, tR = null, maxH = 0, t = 0; run(h, 2.2, B, q => { t += 1 / 30; maxH = Math.max(maxH, q.height); if (q.yaw > maxY) { maxY = q.yaw; tL = t; } if (q.yaw < minY) { minY = q.yaw; tR = t; } });
  ok(maxH > .8, '6 scan: the neck goes up (' + f(maxH) + ')'); ok(maxY > 1.0 && minY < -1.0 && tL < tR, '6 a look to one side (' + f(maxY) + ' at ' + tL.toFixed(2) + ' s) and then the other (' + f(minY) + ' at ' + tR.toFixed(2) + ' s)'); run(h, 3); ok(h.mood === 'rest' && near(h.yaw, 0, .03), '6 then forward and at rest, by itself, in about 2 s'); }

/* 7 the battery: low sinks and droops; charged pops up */
{ const h = M.create(); M.lookAt(h, { x: 20, y: 4, z: -4 }, { hold: 60 }); run(h, 2); M.setCharge(h, .2); run(h, 6); ok(h.low && h.mood === 'droop' && h.height < .03 && h.pitch < -.25 && h.pitch >= -(C.DIP0 + C.DIP1 * h.height) - 1e-9, '7 low charge: the neck sinks to the bottom and the head hangs (height ' + f(h.height) + ', pitch ' + f(h.pitch) + ')');
  M.lookAt(h, { x: 20, y: 2, z: -4 }); run(h, 2.2); ok(h.height < .2 && h.yaw > 1.2, '7 flat, it still turns to look but does not get up (height ' + f(h.height) + ', yaw ' + f(h.yaw) + ')'); run(h, 6); ok(h.mood === 'droop' && h.height < .03, '7 and droops again after');
  M.setCharge(h, .35); run(h, 1); ok(h.low, '7 a little charge is not enough (still low at 35 percent)');
  M.setCharge(h, .6); let peak = 0; run(h, .8, B, q => { peak = Math.max(peak, q.height); }); ok(!h.low && peak > .9, '7 charged: it pops right up (peak ' + f(peak) + ')'); run(h, 3); ok(h.mood === 'rest' && near(h.height, C.REST_H, .03), '7 then settles to rest (' + h.mood + ', ' + f(h.height) + ')'); }

/* 8 a refused grip: a tilt, then a second look from nearer */
{ const h = M.create(), piece = { x: 12.2, y: B.y + .1, z: -4 }; M.peer(h, piece); run(h, 2); const h0 = h.height; M.refused(h); let maxRoll = 0, minRoll = 0, minH = 9, t = 0, tTilt = null, tLow = null; run(h, 2.2, B, q => { t += 1 / 30; if (q.roll > maxRoll) { maxRoll = q.roll; tTilt = t; } minRoll = Math.min(minRoll, q.roll); if (q.height < minH) { minH = q.height; tLow = t; } });
  ok(h.log[h.log.length - 1].mood === 'puzzled' && maxRoll > .4, '8 refused: the head tilts (' + f(maxRoll) + ' rad)'); ok(minH < h0 - .12 && tTilt < tLow && minRoll < -.2, '8 then goes in lower for a second look, tilted the other way (height ' + f(h0) + ' to ' + f(minH) + ', roll ' + f(minRoll) + ')'); ok(near(h.yaw, Math.PI / 2, .1), '8 still on the piece all the while (yaw ' + f(h.yaw) + ')'); run(h, 3); ok(h.mood === 'rest', '8 and it ends by itself'); }

/* 9 idle: calm. A slow glance now and then, never twitchy */
{ const h = M.create({ seed: 3 }); let vmax = 0, prev = 0, moving = 0, steps = 0; run(h, 120, B, q => { vmax = Math.max(vmax, Math.abs(q.yaw - prev) * 30); if (Math.abs(q.vy) > .05 || Math.abs(q.vh) > .03) moving++; steps++; prev = q.yaw; });
  ok(h.glances >= 6 && h.glances <= 15, '9 idle for 2 minutes: ' + h.glances + ' glances (6 to 15)'); ok(vmax < 1.6, '9 the fastest idle turn is slow (' + vmax.toFixed(2) + ' rad/s, a lively one reaches ' + C.V_YAW + ')'); ok(moving / steps < .35, '9 it is still more than half the time (moving ' + Math.round(100 * moving / steps) + ' percent)');
  const a = M.create({ seed: 3 }), b = M.create({ seed: 3 }); run(a, 30); run(b, 30); ok(a.yaw === b.yaw && a.glances === b.glances, '9 the same seed gives the same idle (no clock, no Math.random)'); }

/* 10 the tubes share the travel in thirds */
{ const h = M.create(); h.height = .6; const t = M.tubes(h, 1.5); ok(near(t[0], .3, 1e-9) && near(t[1], .6, 1e-9) && near(t[2], .9, 1e-9), '10 three tubes: each carries a third of the extension (' + t.map(f).join(', ') + ')'); const p = M.headAt(h, B); ok(near(p.y, B.y + B.base + .9, 1e-9) && p.x === B.x, '10 the head sits on the top of the last tube'); }

/* no headroom (parked in its bay, under a roof): the neck never comes up, whatever is asked; the head still turns */
{ const h = M.create(); M.setRoom(h, false); let up = 0, turned = 0; const acts = [x => M.scan(x), x => M.peer(x, { x: 12, y: 2, z: -3 }), x => M.refused(x, { x: 9, y: 2, z: -5 }), x => M.lookAt(x, { x: 0, y: 30, z: 0 }), x => M.setCharge(x, .05), x => M.setCharge(x, .9)];
  for (let i = 0; i < 30; i++) { acts[(i * 5) % acts.length](h); run(h, .4 + (i % 3) * .5, B, x => { up = Math.max(up, x.height); turned = Math.max(turned, Math.abs(x.yaw)); }); } ok(up <= C.REST_H + 1e-9 && h.height < .02 && turned > .6, 'no headroom: through every act the neck never rises above its rest (' + f(up) + ') and ends right down; the head still turns');
  M.setRoom(h, true); M.setCharge(h, .9); M.scan(h); run(h, .6); ok(h.height > .5, 'room again: it comes up'); }
console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ')'); process.exit(fails ? 1 : 0);
