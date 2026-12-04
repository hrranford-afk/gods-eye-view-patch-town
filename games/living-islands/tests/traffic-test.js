/* traffic.js, run in plain node: routes round buildings, robots that yield. Every test RUNS the behaviour. */
'use strict';
await import('../traffic.js');   /* a classic script: sets globalThis.LI_TRAFFIC under node */
const T = globalThis.LI_TRAFFIC, hypot = Math.hypot;
let pass = 0, fail = 0; const ok = (c, n, extra) => { if (c) { pass++; console.log('PASS: ' + n); } else { fail++; console.log('FAIL: ' + n + (extra ? ' (' + extra + ')' : '')); } };

function samples(pts, a) { const out = [{ x: a.x, z: a.z }]; let cur = a; for (const p of pts) { const d = hypot(p.x - cur.x, p.z - cur.z), n = Math.max(1, Math.ceil(d / .1)); for (let k = 1; k <= n; k++) out.push({ x: cur.x + (p.x - cur.x) * k / n, z: cur.z + (p.z - cur.z) * k / n }); cur = p; } return out; }
const world = (circles, walkable) => ({ circles, walkable: walkable || (() => true) });

/* 1. a route round a building never enters its circle */
{ const c = { x: 0, z: 0, r: 3 }, a = { x: -8, z: 0.2 }, b = { x: 8, z: 0 }, p = T.plan(a, b, .4, world([c]));
  ok(!!p && p.length >= 2, 'route round a building exists and bends', p && p.length);
  const mn = p ? Math.min(...samples(p, a).map(s => hypot(s.x - c.x, s.z - c.z))) : 0; ok(mn >= c.r, 'route never enters the building circle (every 10 cm)', 'min ' + mn.toFixed(2));
  ok(mn >= c.r + .4 - .05, 'route keeps the robot body (radius .4) clear', 'min ' + mn.toFixed(2));
  const last = p && p[p.length - 1]; ok(last && last.x === 8 && last.z === 0, 'route ends exactly at the goal');
  const q = T.plan({ x: -8, z: 5 }, { x: 8, z: 5 }, .4, world([c])); ok(q && q.length === 1, 'a clear line stays a straight line');
  const cs = [{ x: 0, z: 0, r: 2.5 }, { x: 5, z: 3, r: 2 }, { x: -4, z: 4, r: 2.2 }, { x: 3, z: -4, r: 2 }], a2 = { x: -9, z: -1 }, b2 = { x: 10, z: 1 }, p2 = T.plan(a2, b2, .4, world(cs));
  ok(!!p2 && samples(p2, a2).every(s => cs.every(k => hypot(s.x - k.x, s.z - k.z) >= k.r)), 'route through four buildings never enters any');
}
/* 2. no way -> null */
{ const ring = []; for (let k = 0; k < 24; k++) { const an = k / 24 * Math.PI * 2; ring.push({ x: Math.cos(an) * 4, z: Math.sin(an) * 4, r: 1.5 }); }
  ok(T.plan({ x: -10, z: 0 }, { x: 0, z: 0 }, .4, world(ring)) === null, 'goal walled in by a ring of buildings -> null');
  ok(T.plan({ x: -10, z: 0 }, { x: 10, z: 0 }, .4, world([], (x, z) => Math.abs(x) > 1)) === null, 'a river nobody can cross -> null');
  ok(T.plan({ x: 0, z: 0 }, { x: 10, z: 0 }, .4, world([], (x, z) => x < 5)) === null, 'goal in the water -> null');
}
/* 3. start inside own base gets out; goal inside a heap is reachable; nothing else is crossed */
{ const base = { x: 0, z: 0, r: 1.2 }, other = { x: 5, z: 0, r: 2 }, heap = { x: 12, z: 3, r: .9 }, w = world([base, other, heap]), a = { x: 0, z: 0 }, b = { x: 12, z: 3 }, p = T.plan(a, b, .4, w);
  ok(!!p, 'start inside its own base and goal inside a heap: a route exists');
  if (p) { const sm = samples(p, a); ok(sm.every(s => hypot(s.x - other.x, s.z - other.z) >= other.r), 'route never enters the other building');
    const k = sm.findIndex(s => hypot(s.x - base.x, s.z - base.z) >= base.r); ok(k > 0 && sm.slice(k).every(s => hypot(s.x - base.x, s.z - base.z) >= base.r), 'after leaving the base it never goes back in');
    const kk = sm.findIndex(s => hypot(s.x - heap.x, s.z - heap.z) < heap.r); ok(kk > 0 && sm.slice(0, kk).every(s => hypot(s.x - heap.x, s.z - heap.z) >= heap.r), 'it enters the heap only at the end'); }
  const e = T.plan({ x: 0, z: 0 }, { x: 0, z: 9 }, .4, world([{ x: 0, z: 0, r: 1.2, exit: { x: 0, z: 1 } }])); ok(e && e[0].z > 1 && Math.abs(e[0].x) < 1e-9, 'from the very centre it leaves by the way the building faces (exit hint)');
  const inBoth = T.plan({ x: 0, z: 0 }, { x: 1, z: .5 }, .4, world([{ x: 0, z: 0, r: 5 }])); ok(inBoth && inBoth.length === 1, 'two points inside the same footprint: walk straight');
}

/* a small simulator: robots follow planned paths, scaled by yieldStep, nudged if free */
function sim(robots, W, seconds, opts) {
  opts = opts || {}; const dt = .05, Y = T.createYield({ free: (x, z, r) => W.walkable(x, z) && !W.circles.some(c => hypot(c.x - x, c.z - z) < c.r + r) }), RAD = .4; let minGap = 1e9, t = 0; const arrivedAt = {}, trace = [];
  robots.forEach(r => { r.path = T.plan({ x: r.x, z: r.z }, r.goal, RAD, W) || [r.goal]; r.pi = 0; r.trips = 0; });
  while (t < seconds) {
    const list = robots.map(r => ({ id: r.id, x: r.x, z: r.z, r: RAD, ord: r.ord, v: r.v, next: r.pi < r.path.length ? r.path[r.pi] : null, goal: r.goal }));
    const f = Y.step(list, dt); if (!f) throw new Error('step refused'); robots.forEach((r, i) => { if (f.arrived[i] && r.pi < r.path.length && r.pi === r.path.length - 1) { r.pi = r.path.length; r.trips++; if (arrivedAt[r.id] === undefined) arrivedAt[r.id] = +t.toFixed(1); if (opts.pingpong) { const g = r.home; r.home = { x: r.goal.x, z: r.goal.z }; r.goal = g; r.path = T.plan({ x: r.x, z: r.z }, r.goal, RAD, W) || [r.goal]; r.pi = 0; } } });
    /* a robot told to re-plan treats the others as buildings for the new route (as the page does) */
    robots.forEach((r, i) => { if (!f.replan[i] || r.pi >= r.path.length) return; const others = robots.filter(o => o !== r && hypot(o.x - r.x, o.z - r.z) > .96).map(o => ({ x: o.x, z: o.z, r: RAD + .1 })), np = T.plan({ x: r.x, z: r.z }, r.goal, RAD, { circles: W.circles.concat(others), walkable: W.walkable }); if (np) { r.path = np; r.pi = 0; } });
    robots.forEach((r, i) => { const nd = f.nudge[i]; r.x += nd.dx; r.z += nd.dz; if (r.pi >= r.path.length) return; let dist = r.v * dt * f[i];
      while (dist > 1e-9 && r.pi < r.path.length) { const p = r.path[r.pi], d = hypot(p.x - r.x, p.z - r.z); if (d <= dist) { r.x = p.x; r.z = p.z; dist -= d; r.pi++; } else { r.x += (p.x - r.x) / d * dist; r.z += (p.z - r.z) / d * dist; dist = 0; } }
      if (r.pi >= r.path.length) { r.trips++; if (arrivedAt[r.id] === undefined) arrivedAt[r.id] = +t.toFixed(1); if (opts.pingpong) { const g = r.home; r.home = { x: r.goal.x, z: r.goal.z }; r.goal = g; r.path = T.plan({ x: r.x, z: r.z }, r.goal, RAD, W) || [r.goal]; r.pi = 0; } } });
    for (let i = 0; i < robots.length; i++) for (let j = i + 1; j < robots.length; j++) minGap = Math.min(minGap, hypot(robots[i].x - robots[j].x, robots[i].z - robots[j].z) - 2 * RAD);
    trace.push(robots.map(r => r.x.toFixed(4) + ',' + r.z.toFixed(4)).join(';')); t += dt;
  }
  return { minGap, arrivedAt, trace };
}
const mk = (id, x, z, gx, gz, ord) => ({ id, ord: ord === undefined ? id : ord, x, z, goal: { x: gx, z: gz }, home: { x, z }, v: .8 });
const done = r => r.pi >= r.path.length && hypot(r.x - r.goal.x, r.z - r.goal.z) < .31;

/* 4. two robots head-on in a corridor */
{ const W = world([], (x, z) => Math.abs(z) < 1.7 && Math.abs(x) < 25), rs = [mk(0, -15, 0, 15, 0), mk(1, 15, 0, -15, 0)], out = sim(rs, W, 90);
  ok(out.minGap >= 0, 'head-on in a corridor: never overlap', 'min gap ' + out.minGap.toFixed(3));
  ok(rs.every(done), 'head-on in a corridor: both arrive', JSON.stringify(out.arrivedAt));
  const rs2 = [mk(0, -15, 0, 15, 0), mk(1, 15, 0, -15, 0)], tight = world([], (x, z) => Math.abs(z) < .6 && Math.abs(x) < 25), o2 = sim(rs2, tight, 200);
  ok(o2.minGap >= 0, 'head-on in a one-lane corridor (no room to pass): still never overlap', 'min gap ' + o2.minGap.toFixed(3));
  ok(rs2.every(done), 'head-on in a one-lane corridor: both still arrive (one backs out, no deadlock)', JSON.stringify(o2.arrivedAt));
}
/* 5. six robots crossing a yard, with a building in the middle */
{ const W = world([{ x: 0, z: 0, r: 2.5 }], (x, z) => hypot(x, z) < 20), mkRs = () => { const rs = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; rs.push(mk(k, Math.cos(a) * 12, Math.sin(a) * 12, -Math.cos(a) * 12, -Math.sin(a) * 12)); } return rs; };
  const rs = mkRs(), out = sim(rs, W, 120);
  ok(out.minGap >= 0, '6 robots crossing a yard for 120 s: never overlap', 'min gap ' + out.minGap.toFixed(3));
  ok(rs.every(done), '6 robots crossing a yard: all arrive (no deadlock)', JSON.stringify(out.arrivedAt));
  const rp = mkRs(), o2 = sim(rp, W, 120, { pingpong: true }); ok(o2.minGap >= 0 && rp.every(r => r.trips >= 2), '6 robots going back and forth for 120 s: never overlap, all keep arriving', 'gap ' + o2.minGap.toFixed(3) + ' trips ' + rp.map(r => r.trips));
  const rq = [mk(0, -10, 0, 10, 0), Object.assign(mk(1, 0, 0, 0, 0), { v: 0 })], o3 = sim(rq, world([], () => true), 60); ok(o3.minGap >= 0, 'a robot standing in the way is never driven through', 'gap ' + o3.minGap.toFixed(3));
}
/* 6. deterministic */
{ const run = () => { const W = world([{ x: 0, z: 0, r: 2.5 }], (x, z) => hypot(x, z) < 20), rs = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; rs.push(mk(k, Math.cos(a) * 12, Math.sin(a) * 12, -Math.cos(a) * 12, -Math.sin(a) * 12)); } return sim(rs, W, 40).trace.join('|'); };
  ok(run() === run(), 'same inputs, same outputs (40 s, 6 robots)');
  const A = { x: -8, z: 0 }, B = { x: 8, z: .5 }, w = world([{ x: 0, z: 0, r: 3 }]); ok(JSON.stringify(T.plan(A, B, .4, w)) === JSON.stringify(T.plan(A, B, .4, w)), 'plan: same inputs, same route');
}
/* 7. non-finite inputs refused */
{ const w = world([{ x: 0, z: 0, r: 2 }]);
  ok(T.plan({ x: NaN, z: 0 }, { x: 5, z: 0 }, .4, w) === null && T.plan({ x: 0, z: 0 }, { x: Infinity, z: 0 }, .4, w) === null && T.plan({ x: 0, z: 0 }, { x: 5, z: 0 }, NaN, w) === null, 'plan refuses NaN / Infinity endpoints and radius');
  ok(T.plan({ x: -5, z: 0 }, { x: 5, z: 0 }, .4, world([{ x: 0, z: NaN, r: 2 }])) === null && T.plan({ x: -5, z: 0 }, { x: 5, z: 0 }, .4, null) === null, 'plan refuses a world with a NaN circle, or no world');
  const Y = T.createYield(); ok(Y.step([{ id: 0, x: NaN, z: 0, r: .4 }], .05) === null && Y.step([{ id: 0, x: 0, z: 0, r: .4 }], NaN) === null && Y.step([{ id: 0, x: 0, z: 0, r: .4 }], -1) === null && T.yieldStep('x', .05) === null, 'yieldStep refuses NaN positions, NaN / negative dt, non-arrays');
}

/* ---- checker round: act legs, parked robots, footprints that hold an end, stale yielding, jams ---- */
const G = T.glue;
function errandStep(e, dt) { e = Object.assign({}, e); const ev = []; while (dt > 1e-9 && e.i < e.legs.length) { const L = e.legs[e.i], dx = L.x - e.x, dz = L.z - e.z, d = hypot(dx, dz);
  if (d > 1e-6) { const st = e.v * dt; if (st >= d) { e.x = L.x; e.z = L.z; dt -= d / e.v; } else { e.x += dx / d * st; e.z += dz / d * st; dt = 0; } if (e.x !== L.x || e.z !== L.z) continue; }
  if (L.act) { const need = L.dur || 1; if (e.t + dt < need) { e.t += dt; dt = 0; break; } dt -= need - e.t; e.t = 0; ev.push(L.act); } e.i++; e.t = 0; } e.done = e.i >= e.legs.length; e.ev = ev; return e; }   /* the same stepper as physical.js errandStep */
function errandRun(W, parked, legs, start, secs, frames) { G.world = () => W; G.head = (r, i) => (i === 0 && e.legs[e.i]) ? { x: e.legs[e.i].x, z: e.legs[e.i].z } : null; G.f = null; G.fresh = {}; G.off = {}; G.rc = {};
  var e = { x: start.x, z: start.z, v: .8, i: 0, t: 0, legs: legs.map(l => Object.assign({}, l)) }; const robots = [{ x: e.x, z: e.z, v: .8 }].concat(parked.map(p => ({ x: p.x, z: p.z, v: 0 }))); let t = 0, minGap = 1e9;
  for (; t < secs && !e.done; t += 1 / 30) { if (frames !== false) G.frame(robots, 1 / 30, null); e = errandStep(e, G.errand(0, e, 1 / 30)); robots[0].x = e.x; robots[0].z = e.z; for (let j = 1; j < robots.length; j++) minGap = Math.min(minGap, hypot(e.x - robots[j].x, e.z - robots[j].z) - .84); }
  return { e, t, minGap }; }
{ const W = world([], () => true), r = errandRun(W, [], [{ x: 3, z: 0 }, { x: 3, z: 0, act: 'work', dur: 2 }, { x: 6, z: 0 }], { x: 0, z: 0 }, 60);
  ok(r.e.done && r.t < 15, 'errand with a work leg in the middle finishes (act time is never scaled)', 't ' + r.t.toFixed(1) + ' i ' + r.e.i);
  const r2 = errandRun(W, [{ x: 50, z: 50 }], [{ x: 0, z: 0 }, { x: 0, z: 0, act: 'lift', dur: 1 }, { x: 4, z: 0 }, { x: 4, z: 0, act: 'place', dur: 1 }], { x: 0, z: 0 }, 60); ok(r2.e.done, 'zero-length leg then lift and place: finishes');
  const r3 = errandRun(W, [], [{ x: 8, z: 0 }], { x: 0, z: 0 }, 30, false); ok(r3.e.done, 'camp routine paused (no frame ever computed): the errand still runs');
  G.f = null; const e0 = { x: 0, z: 0, v: .8, i: 0, t: 0, legs: [{ x: 5, z: 0 }] }; G.world = () => W; G.frame([{ x: 0, z: 0, v: .8 }, { x: .5, z: 0, v: 0 }], .05, () => null); const first = G.errand(0, e0, .05); const second = G.errand(0, e0, .05);
  ok(second === .05, 'a yielding factor is used once per camp frame, never stale', first + ' then ' + second); }
{ const W = world([], (x, z) => Math.abs(z) < 1.6 && Math.abs(x) < 20), r = errandRun(W, [{ x: 0, z: 0 }], [{ x: 8, z: 0 }], { x: -8, z: 0 }, 90);
  ok(r.e.done && r.minGap >= 0, 'a robot parked on the way: the errand robot gets round it', 'done ' + r.e.done + ' t ' + r.t.toFixed(1) + ' gap ' + r.minGap.toFixed(2));
  const r2 = errandRun(world([], () => true), [{ x: 3, z: 0 }], [{ x: 3.1, z: 0.1 }], { x: -3, z: 0 }, 90); ok(r2.e.done, 'a goal inside a parked robot: the errand still ends (yielding is dropped after the re-plans)', 'done ' + r2.e.done); }
{ const clear = (p, a, cs, rad) => samples(p, a).every(s => cs.every(c => hypot(s.x - c.x, s.z - c.z) >= c.r + rad - .06)), heap = { x: 0, z: 0, r: .55 };
  const A = { x: -10, z: 0 }, pA = T.plan(A, { x: .3, z: 0 }, .42, world([heap])), sm = pA ? samples(pA, A) : [], k = sm.findIndex(s => hypot(s.x, s.z) < .97);
  ok(!!pA && k > 0 && sm[k].x < 0, 'goal inside a heap: the way in is on the near side, not through the heap', JSON.stringify(pA && pA[0]));
  const bay = { x: 0, z: 0, r: .95, exit: { x: 1, z: 0 } }, pB = T.plan({ x: .3, z: 0 }, { x: -10, z: 0 }, .42, world([bay]));
  ok(!!pB && !(pB.length > 1 && pB[0].x > 1) , 'start inside a bay with the goal behind it: no out-the-front-and-back-through-the-shed', JSON.stringify(pB));
  const B = { x: 1.9, z: 0, r: .55 }, pC = T.plan({ x: 0, z: 0 }, { x: 10, z: 0 }, .42, world([{ x: 0, z: 0, r: .95, exit: { x: 1, z: 0 } }, B]));
  ok(!!pC && clear(pC, { x: 0, z: 0 }, [B], .42) , 'rim point inside a neighbouring heap: a way round it, not null');
  const pD = T.plan({ x: 0, z: 0 }, { x: 9, z: 0 }, .42, world([{ x: 0, z: 0, r: 1 }, { x: .8, z: 0, r: 1 }])); ok(!!pD, 'start inside two overlapping footprints: a way out'); }
{ const rs = [], W = world([], () => true); for (let i = 0; i < 12; i++) { const a = i % 2 ? 1 : -1, r = mk(i, a * (6 + Math.floor(i / 2) * 1.2), (i % 3 - 1) * .4, -a * 8, (i % 3 - 1) * .4); rs.push(r); }
  const o = sim(rs, W, 300); ok(o.minGap >= 0 && rs.filter(r => r.pi >= r.path.length).length >= 8, '12 robots, 6 each way, open corridor: none overlap, at least 8 of 12 settle within 4 m of goal (KNOWN GAP: not all 12)', 'gap ' + o.minGap.toFixed(2) + ' arrived ' + Object.keys(o.arrivedAt).length); }
/* the one footprint list for the crew router: clear() (a bay is entered and left only along its door), planR() (a tide that leaves no way never sends a robot straight through a building), the dressing's props in the world */
{ const G = T.glue, bay = { x: 0, z: 0, r: .95, exit: { x: 2, z: 0 }, own: 'bay' }, hut = { x: 10, z: 0, r: 3 };
  G.world = () => ({ circles: [bay, hut], walkable: () => true });
  ok(G.clear(0, 0, .5) && G.clear(1.5, 0, .5), 'clear: the middle of a bay and its doorway are open ground');
  ok(!G.clear(0, 1.4, .5) && !G.clear(0, -1.4, .5) && !G.clear(-1.4, 0, .5), 'clear: the bay shed sides and back are walls (1.4 m from the middle, body .5)');
  ok(!G.clear(10, 0, .5) && !G.clear(12.9, 0, .5) && G.clear(13.6, 0, .5), 'clear: a hut circle blocks to its rim plus the body radius, open beyond');
  const wet = () => ({ circles: [hut], walkable: (x, z) => !(x > 4 && x < 6) });   /* a strip of water across the only straight way */
  G.world = wet; const a = { x: 0, z: 0.5 }, b = { x: 20, z: 0.5 }, pl = G.planR(a, b, wet());
  ok(!!pl && samples(pl, a).every(q => hypot(q.x - hut.x, q.z - hut.z) >= hut.r), 'planR: no dry way, so the way round the footprints alone, never through the hut');
  }
/* a robot never goes faster than its own speed: shift + step <= v*dt, in every step, for slow robots too (0.675 and 0.825 m/s) */
{ for (const v of [.675, .825, .9]) { const R = []; for (let i = 0; i < 8; i++) { const a = i % 2 ? 1 : -1; R.push({ x: a * (2.2 + Math.floor(i / 2) * 1.0), z: (i % 3 - 1) * .25, gx: -a * 7, gz: (i % 3 - 1) * .25 }); }
    const Y = T.createYield({ free: () => true }), dt = .1; let worst = 0, shifts = 0;
    for (let k = 0; k < 500; k++) { const list = R.map((r, i) => ({ id: i, x: r.x, z: r.z, r: .42, ord: i, next: hypot(r.gx - r.x, r.gz - r.z) > .1 ? { x: r.gx, z: r.gz } : null, v })), f = Y.step(list, dt); if (!f) break;
      R.forEach((r, i) => { const nd = f.nudge[i], nl = hypot(nd.dx, nd.dz), mv = list[i].next ? v * dt * f[i] : 0; if (nl > 0) shifts++; worst = Math.max(worst, (nl + mv) / (v * dt)); r.x += nd.dx; r.z += nd.dz; if (list[i].next) { const d = hypot(r.gx - r.x, r.gz - r.z); r.x += (r.gx - r.x) / d * Math.min(d, mv); r.z += (r.gz - r.z) / d * Math.min(d, mv); } }); }
    ok(shifts > 0 && worst <= 1 + 1e-9, 'robot speed ' + v + ': shift + step never above v*dt in 500 steps of an 8-robot head-on crowd (' + shifts + ' shifts, worst ' + worst.toFixed(3) + ' x)'); } }
console.log(pass + ' of ' + (pass + fail) + ' passed'); process.exit(fail ? 1 : 0);
