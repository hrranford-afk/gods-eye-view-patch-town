/* Living Islands: TRAFFIC (robots no longer drive through buildings or through each other). Loaded only when the page URL has &traffic=1 (islands_look.html); with no flag this file is never fetched and nothing changes.
   Pure (no THREE, no DOM, no Math.random, no wall clock); UMD: module.exports in node, window.LI_TRAFFIC in the page. tests/traffic-test.js runs it in plain node.
   plan(from, to, radius, world): world = { circles:[{x,z,r,exit?}], walkable(x,z) }. A straight line if clear, else a 0.5 m grid A-star, pulled tight. null = no way (or a non-finite input).
     A circle that holds the start (a robot in its own bay) or the goal (a heap it must reach) is left / entered by the shortest way (straight out through its rim, along c.exit if the start is its very centre); a circle holding
     both is not an obstacle for this route; no other circle is ever crossed.
   createYield(opts).step(robots, dt): robots = [{id,x,z,r,heading|next,ord,v?}] (no heading and no next = standing still). Returns an array of speed factors 0..1 (same order); array.nudge[i] = {dx,dz} is a small sideways or backward shift
     to apply to that robot this step (side-step in a head-on meeting, back out of a squeeze); array.replan[i] is true when a robot has waited too long and should plan afresh. Two robots never get closer than r1 + r2 + a margin: the
     lower one slows then waits; head-on pairs each keep to their right; a wait longer than WAIT_MAX seconds (counted with dt) hands that robot the newest priority grant, so a ring of waiters always breaks. Deterministic. */
(function (root) {
'use strict';
const hypot = Math.hypot, fin = v => typeof v === 'number' && isFinite(v);
const CELL = .5, SLACK = .03, STEP = .1;

function validWorld(w) { return !!w && Array.isArray(w.circles) && w.circles.every(c => c && fin(c.x) && fin(c.z) && fin(c.r) && c.r >= 0); }
function plan(from, to, radius, world) {
  if (!from || !to || !fin(from.x) || !fin(from.z) || !fin(to.x) || !fin(to.z) || !fin(radius) || radius < 0 || !validWorld(world)) return null;
  const walk = typeof world.walkable === 'function' ? world.walkable : () => true, cs = world.circles, inf = c => c.r + radius + SLACK;
  const inside = (c, p) => hypot(c.x - p.x, c.z - p.z) < c.r + radius - 1e-9;
  const both = new Set(cs.filter(c => inside(c, from) && inside(c, to)));
  const outs = cs.filter(c => inside(c, from) && !both.has(c)), ins = cs.filter(c => inside(c, to) && !both.has(c));
  const exempt = new Set(cs.filter(c => inside(c, from) || inside(c, to))), stubs = new Map();
  const segD = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz, t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2)); return hypot(x - s[0] - dx * t, z - s[1] - dz * t); };
  /* a footprint that holds the start or goal is open only along its short stub (start -> rim, rim -> goal): anywhere else inside it is blocked again */
  const blocked = (x, z) => { for (const c of cs) { if (both.has(c)) continue; if (hypot(c.x - x, c.z - z) < inf(c) && !(stubs.get(c) || []).some(s => segD(x, z, s) < radius + .06)) return true; } return false; };
  const anyExempt = (x, z) => { for (const c of exempt) if (hypot(c.x - x, c.z - z) < c.r + radius + .05) return true; return false; };
  const bad = (x, z) => blocked(x, z) || !(walk(x, z) || anyExempt(x, z));
  const los = (a, b) => { const d = hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / STEP)); for (let k = 1; k <= n; k++) if (bad(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false; return true; };
  /* the shortest way out of / into a footprint c from point p: straight toward the other end (or along c.exit when p is its very centre), else the nearest direction whose rim point and stub are clear of every other footprint */
  const hitOther = (x, z) => { for (const c2 of cs) if (!exempt.has(c2) && hypot(c2.x - x, c2.z - z) < inf(c2)) return true; return false; };
  const rim = (c, p, toward) => { const R = c.r + radius + .05, wx = p.x - c.x, wz = p.z - c.z; let base = Math.atan2(toward.z - p.z, toward.x - p.x); if (hypot(toward.x - p.x, toward.z - p.z) < 1e-9) base = Math.atan2(wz, wx);
    const angs = []; if (hypot(wx, wz) < .05 && c.exit && fin(c.exit.x) && fin(c.exit.z) && hypot(c.exit.x, c.exit.z) > 1e-9) angs.push(Math.atan2(c.exit.z, c.exit.x)); for (const k of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.2, -2.2, 2.8, -2.8, Math.PI]) angs.push(base + k);
    for (const a of angs) { const ux = Math.cos(a), uz = Math.sin(a), b = wx * ux + wz * uz, disc = b * b - (wx * wx + wz * wz - R * R); if (disc < 0) continue; const t = -b + Math.sqrt(disc); if (t < 0) continue; const q = { x: p.x + ux * t, z: p.z + uz * t };
      let clear = !hitOther(q.x, q.z); for (let k = 1; clear && k < 8; k++) if (hitOther(p.x + ux * t * k / 8, p.z + uz * t * k / 8)) clear = false; if (clear) return q; }
    return null; };
  const head = [], tail = []; let A0 = { x: from.x, z: from.z }, B0 = { x: to.x, z: to.z };
  const addStub = (c, a, b) => { const l = stubs.get(c) || []; l.push([a.x, a.z, b.x, b.z]); stubs.set(c, l); };
  for (let g = 0; g < 4 && outs.length; g++) { const c = outs.shift(); if (!inside(c, A0)) continue; const p = rim(c, A0, B0); if (!p) return null; addStub(c, A0, p); head.push(p); A0 = p; }
  for (let g = 0; g < 4 && ins.length; g++) { const c = ins.shift(); if (!inside(c, B0)) continue; const p = rim(c, B0, A0); if (!p) return null; addStub(c, B0, p); tail.unshift(p); B0 = p; }
  const mid = route(A0, B0);
  if (!mid) return null;
  const out = head.concat(mid);
  if (tail.length) { out.pop(); for (const p of tail) out.push(p); out.push({ x: to.x, z: to.z }); }
  return out;
  function route(a, b) {
    if (los(a, b)) return [b];
    if (bad(b.x, b.z) && !anyExempt(b.x, b.z)) return null;
    const pad = 12, minx = Math.min(a.x, b.x) - pad, minz = Math.min(a.z, b.z) - pad, W = Math.ceil((Math.abs(b.x - a.x) + 2 * pad) / CELL), H = Math.ceil((Math.abs(b.z - a.z) + 2 * pad) / CELL);
    const id = (i, j) => j * W + i, cx = i => minx + (i + .5) * CELL, cz = j => minz + (j + .5) * CELL, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const si = clamp(Math.floor((a.x - minx) / CELL), 0, W - 1), sj = clamp(Math.floor((a.z - minz) / CELL), 0, H - 1), ei = clamp(Math.floor((b.x - minx) / CELL), 0, W - 1), ej = clamp(Math.floor((b.z - minz) / CELL), 0, H - 1);
    const memo = new Map(), cb = (i, j) => { const k = id(i, j); let v = memo.get(k); if (v === undefined) { v = bad(cx(i), cz(j)); memo.set(k, v); } return v; };
    const g = new Float64Array(W * H).fill(Infinity), from_ = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), heap = [];
    const push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
    const h = (i, j) => hypot(i - ei, j - ej); g[id(si, sj)] = 0; push(h(si, sj), id(si, sj)); let found = false, guard = 0;
    while (heap.length && guard++ < 400000) { const [, k] = pop(); if (done[k]) continue; done[k] = 1; const i = k % W, j = (k - i) / W; if (i === ei && j === ej) { found = true; break; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const nk = id(ni, nj); if (done[nk]) continue;
        if (!(ni === ei && nj === ej) && !(ni === si && nj === sj) && cb(ni, nj)) continue; if (di && dj && (cb(i + di, j) || cb(i, j + dj))) continue;
        const c = g[k] + (di && dj ? 1.4142 : 1); if (c < g[nk]) { g[nk] = c; from_[nk] = k; push(c + h(ni, nj), nk); } } }
    if (!found) return null;
    const cells = []; for (let k = id(ei, ej); k !== -1; k = from_[k]) cells.push({ x: cx(k % W), z: cz(Math.floor(k / W)) }); cells.reverse(); cells[0] = { x: a.x, z: a.z }; cells[cells.length - 1] = { x: b.x, z: b.z };
    const pts = []; let cur = cells[0], idx = 1;
    while (idx < cells.length) { let far = -1; for (let q = cells.length - 1; q >= idx; q--) if (los(cur, cells[q])) { far = q; break; } if (far < 0) far = idx; pts.push(cells[far]); cur = cells[far]; idx = far + 1; }
    return pts;
  }
}

/* ---- yielding ---- */
const SETTLE = .3, MARGIN = .25, HARD = .1, PASS = .15, ZONE = 3, SIDE_V = .6, BACK_V = .5, WAIT_MAX = 5, GRANT_TTL = 12;
function createYield(opts) {
  opts = opts || {}; const free = typeof opts.free === 'function' ? opts.free : null, WAITMAX = fin(opts.waitMax) ? opts.waitMax : WAIT_MAX;
  const S = new Map(); let time = 0, grants = 0;
  const ramp = (gap, m) => Math.max(0, Math.min(1, (gap - m) / .6));
  function step(robots, dt) {
    if (!Array.isArray(robots) || !fin(dt) || dt < 0) return null;
    for (const r of robots) if (!r || !fin(r.x) || !fin(r.z) || !fin(r.r) || r.r < 0 || r.id === undefined || (r.ord !== undefined && !fin(r.ord))) return null;
    const n = robots.length, H = new Array(n), mover = new Array(n), seen = new Set(), arrived = new Array(n).fill(false);
    for (let i = 0; i < n; i++) { const r = robots[i]; let hx = 0, hz = 0, m = false;
      if (fin(r.heading)) { hx = Math.sin(r.heading); hz = Math.cos(r.heading); m = true; } else if (r.next && fin(r.next.x) && fin(r.next.z)) { const dx = r.next.x - r.x, dz = r.next.z - r.z, d = hypot(dx, dz); if (d > 1e-6) { hx = dx / d; hz = dz / d; m = true; } }
      if (r.still) m = false; if (m && r.goal && fin(r.goal.x) && fin(r.goal.z)) { const q = S.get(r.id), gk = r.goal.x + ',' + r.goal.z; if (q && q.gk !== gk) { q.gk = gk; q.settled = false; } if (hypot(r.goal.x - r.x, r.goal.z - r.z) < SETTLE || (q && q.settled)) { m = false; arrived[i] = true; } } H[i] = [hx, hz]; mover[i] = m; seen.add(r.id); }
    for (const k of Array.from(S.keys())) if (!seen.has(k)) S.delete(k);
    time += dt; const st = i => { const id = robots[i].id; let s = S.get(id); if (!s) { s = { wait: 0, grant: 0, gt: -1e9, calm: 0 }; S.set(id, s); } return s; };
    const grantOf = i => { const s = st(i); return time - s.gt < GRANT_TTL ? s.grant : 0; };
    const beats = (j, i) => { if (!mover[j]) return true; if (!mover[i]) return false; if (robots[j].fixed && robots[i].fixed) { const oj = robots[j].ord || 0, oi = robots[i].ord || 0; if (oj !== oi) return oj < oi; return String(robots[j].id) < String(robots[i].id); }   /* two robots whose order is fixed elsewhere (the crew model's own rule) never swap by a wait grant */
      const gj = grantOf(j), gi = grantOf(i); if (gj !== gi) return gj > gi; const oj = robots[j].ord || 0, oi = robots[i].ord || 0; if (oj !== oi) return oj < oi; return String(robots[j].id) < String(robots[i].id); };
    const f = new Array(n).fill(1), nudge = new Array(n), replan = new Array(n).fill(false); for (let i = 0; i < n; i++) nudge[i] = { dx: 0, dz: 0 };
    const hardBlock = new Array(n).fill(false);
    for (let i = 0; i < n; i++) { if (!mover[i]) { f[i] = 0; continue; } const a = robots[i], hx = H[i][0], hz = H[i][1], rx = hz, rz = -hx;
      for (let j = 0; j < n; j++) { if (j === i) continue; const b = robots[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), need = a.r + b.r, gap = d - need; if (gap > ZONE) continue;
        const along = dx * hx + dz * hz, cross = dx * rx + dz * rz, clear = need + PASS;
        if (gap < 0 && along <= 0 && mover[i]) { /* already touching and moving away from it: fine */ continue; }
        const blocking = (along > -need * .5 && Math.abs(cross) < clear) || gap < MARGIN * .5; if (!blocking) continue;
        const headOn = mover[j] && (H[i][0] * H[j][0] + H[i][1] * H[j][1]) < -.6, iyield = beats(j, i);
        if (headOn) {
          /* both keep to their own right; the lateral gap opens while the factor only guards the last margin */
          const want = (clear - Math.abs(cross)) + .05; let sg = cross > 0 ? -1 : 1, moved = false; if (Math.abs(cross) < 1e-3) sg = 1;
          const tryS = s => { const mv = Math.min(SIDE_V * dt, Math.max(want, 0)) * s; const nx = a.x + rx * mv, nz = a.z + rz * mv; return (!free || free(nx, nz, a.r)) ? { dx: rx * mv, dz: rz * mv } : null; };
          const side = Math.abs(cross) < 1e-3 ? 1 : (cross > 0 ? -1 : 1); let nd = tryS(side) || tryS(-side);
          if (nd && Math.abs(cross) < clear) { nudge[i].dx += nd.dx; nudge[i].dz += nd.dz; moved = true; }
          if (!moved && Math.abs(cross) < clear && iyield && gap < MARGIN * 2) { const mv = BACK_V * dt, nx = a.x - hx * mv, nz = a.z - hz * mv; if (!free || free(nx, nz, a.r)) { nudge[i].dx -= hx * mv; nudge[i].dz -= hz * mv; } }
          f[i] = Math.min(f[i], ramp(gap, iyield ? MARGIN : HARD));
        } else if (iyield) { f[i] = Math.min(f[i], ramp(gap, MARGIN)); if (gap < 0) { const u = d > 1e-6 ? d : 1, mv = BACK_V * dt; nudge[i].dx -= dx / u * mv; nudge[i].dz -= dz / u * mv; } }
        else { f[i] = Math.min(f[i], ramp(gap, HARD));
          /* the lower robot that sits in the winner's way gives way: sideways off its line, else backwards */
          if (mover[j] && gap < MARGIN * 4) { const mv = SIDE_V * dt, sgn = cross > 0 ? 1 : -1, tries = [[rx * sgn, rz * sgn], [-rx * sgn, -rz * sgn], [-dx / (d || 1), -dz / (d || 1)]]; for (const [ux, uz] of tries) { const nx = b.x + ux * mv, nz = b.z + uz * mv; if (!free || free(nx, nz, b.r)) { nudge[j].dx += ux * mv; nudge[j].dz += uz * mv; break; } } } }
      }
      if (opts.vmax !== undefined || robots[i].v !== undefined) { /* never close further than the gap in one step, whatever dt is */ }
    }
    /* never overshoot a margin in one big step */
    for (let i = 0; i < n; i++) { const a = robots[i]; if (!mover[i] || !fin(a.v) || dt <= 0 || f[i] <= 0) continue; let lim = 1;
      for (let j = 0; j < n; j++) { if (j === i) continue; const b = robots[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), gap = d - a.r - b.r, along = dx * H[i][0] + dz * H[i][1]; if (along <= 0 || gap > ZONE) continue;
        const close = (a.v + (mover[j] && fin(b.v) ? b.v : 0)) * dt; if (close > 0) lim = Math.min(lim, Math.max(0, (gap - HARD * .5)) / close); }
      f[i] = Math.min(f[i], lim); }
    /* last word: where every robot would stand after its step (move + nudge); a pair that would end too close is stopped, the lower one first, until none does */
    const vOf = i => fin(robots[i].v) ? robots[i].v : .8, pred = i => ({ x: robots[i].x + nudge[i].dx + (mover[i] ? H[i][0] * vOf(i) * dt * f[i] : 0), z: robots[i].z + nudge[i].dz + (mover[i] ? H[i][1] * vOf(i) * dt * f[i] : 0) });
    for (let pass = 0; pass < 6; pass++) { let any = false; const P = robots.map((_, i) => pred(i));
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const need = robots[i].r + robots[j].r, g = hypot(P[i].x - P[j].x, P[i].z - P[j].z) - need, g0 = hypot(robots[i].x - robots[j].x, robots[i].z - robots[j].z) - need;
        if (g < .02 && g < g0 - 1e-9) { const loser = beats(j, i) ? i : j, other = loser === i ? j : i; any = true;
          if (f[loser] > 0 || nudge[loser].dx || nudge[loser].dz) { f[loser] = 0; nudge[loser] = { dx: 0, dz: 0 }; } else { f[other] = 0; nudge[other] = { dx: 0, dz: 0 }; } } }
      if (!any) break; }
    /* a robot never goes faster than its own speed: the shift (side-step, back-off) and the step together are at most v*dt */
    for (let i = 0; i < n; i++) { const b = vOf(i) * dt, nl = hypot(nudge[i].dx, nudge[i].dz); if (nl > b && nl > 0) { nudge[i].dx *= b / nl; nudge[i].dz *= b / nl; } const left = Math.max(0, b - Math.min(nl, b)); if (mover[i] && f[i] * b > left) f[i] = b > 0 ? left / b : 0; }
    for (let i = 0; i < n; i++) { const s = st(i), g = robots[i].goal; if (g && fin(g.x) && fin(g.z)) { s.gk = g.x + ',' + g.z; if (mover[i] && s.wait > 2.5 && hypot(g.x - robots[i].x, g.z - robots[i].z) < 4) s.settled = true; } /* a goal that others already stand on: near enough counts as arrived */
      if (mover[i] && f[i] < .05) { s.wait += dt; s.calm = 0; } else { s.calm += dt; if (s.calm > 2) s.wait = 0; else s.wait = Math.max(0, s.wait - dt * .5); }
      if (s.wait > WAITMAX) { s.wait = 0; s.grant = ++grants; s.gt = time; replan[i] = true; } }
    f.nudge = nudge; f.replan = replan; f.arrived = arrived; return f;
  }
  return { step, state: () => Array.from(S.entries()).map(([id, s]) => ({ id, wait: s.wait })) };
}
const _default = createYield();
const yieldStep = (robots, dt) => _default.step(robots, dt);

/* ---- glue the page hooks talk to (inactive until physical.js hands it a world: only with &traffic=1) ---- */
const glue = { world: null, head: null, radius: .42, f: null, ids: null, stats: { plans: 0, fallback: 0, frames: 0 }, Y: createYield({ free: (x, z, r) => glue.free(x, z, r) }),
  on() { return typeof glue.world === 'function'; },
  free(x, z, r) { try { const w = glue.world(); if (!w) return true; if (w.walkable && !w.walkable(x, z)) return false; return !w.circles.some(c => hypot(c.x - x, c.z - z) < c.r + r - .05); } catch (e) { return true; } },
  /* a way round the footprints; when the ground test (tide) leaves no way, the way round the footprints alone (a wet foot is better than a walk through a wall) */
  planR(a, b, w) { let pl = plan(a, b, glue.radius, w); if (!pl && w && w.walkable) pl = plan(a, b, glue.radius, { circles: w.circles }); return pl; },
  /* the one ground test for a robot's centre that walks with a body of radius r: clear of every footprint (a bay shed is entered and left only along its door) */
  clear(x, z, r) { let w; try { w = glue.world(); } catch (e) { return true; } if (!w) return true;
    for (const c of w.circles) { if (hypot(c.x - x, c.z - z) >= c.r + r) continue;
      if (c.own === 'bay' && c.exit) { const el = hypot(c.exit.x, c.exit.z) || 1, ux = c.exit.x / el, uz = c.exit.z / el, t = Math.max(0, Math.min(el, (x - c.x) * ux + (z - c.z) * uz)); if (hypot(x - c.x - ux * t, z - c.z - uz * t) < .6) continue; }
      return false; }
    return true; },
  route(p0, pts) { /* pts: [[x,z],...] or [{x,z}] -> same shape, planned leg by leg; a leg with no way stays straight */
    if (!glue.on()) return pts; let w; try { w = glue.world(); } catch (e) { return pts; } if (!w) return pts; const out = []; let cur = { x: p0.x, z: p0.z };
    for (const q of pts) { const to = Array.isArray(q) ? { x: q[0], z: q[1] } : q, pl = glue.planR(cur, to, w); glue.stats.plans++; if (!pl) { glue.stats.fallback++; out.push(q); } else for (let k = 0; k < pl.length; k++) { const last = k === pl.length - 1; out.push(last ? q : (Array.isArray(q) ? [pl[k].x, pl[k].z] : { x: pl[k].x, z: pl[k].z })); } cur = to; }
    return out; },
  /* a robot that waited too long: the rest of its way planned afresh with the other robots as small buildings (null when there is no way: it keeps waiting) */
  detour(r, pts, robots) { let w; try { w = glue.world(); } catch (e) { return null; } if (!w) return null; const others = robots.filter(o => o !== r && hypot(o.x - r.x, o.z - r.z) > .96).map(o => ({ x: o.x, z: o.z, r: glue.radius + .1 })), W = { circles: w.circles.concat(others), walkable: w.walkable }, out = []; let cur = { x: r.x, z: r.z };
    for (const q of pts) { const to = Array.isArray(q) ? { x: q[0], z: q[1] } : q, pl = glue.planR(cur, to, W); if (!pl) return null; pl.forEach((p, k) => out.push(k === pl.length - 1 ? q : (Array.isArray(q) ? [p.x, p.z] : { x: p.x, z: p.z }))); cur = to; } return out; },
  frame(robots, dt, nextOf) { /* once per frame, from the camp routine: all robots; the physical errands read the result */
    if (!glue.on()) return null; const list = robots.map((r, i) => { let nx = (nextOf && nextOf(r, i)) || (glue.head ? glue.head(r, i) : null) || (glue.crewHead ? glue.crewHead(r, i) : null); if (nx && hypot(nx.x - r.x, nx.z - r.z) <= 1e-6) nx = null; return { id: i, x: r.x, z: r.z, r: glue.radius, ord: nx && fin(nx.ord) ? nx.ord : i, next: nx, v: r.v, fixed: !!(nx && nx.fixed) }; }); const f = _stepOn(list, dt); if (!f) return null; glue.f = f; glue.robots = robots; glue.fresh = {}; glue.off = glue.off || {}; for (let i = 0; i < robots.length; i++) { glue.fresh[i] = true; if (glue.off[i] > 0) glue.off[i] -= dt; } glue.stats.frames++; glue.fno = (glue.fno || 0) + 1; return f; },
  errand(i, e, dt) { /* a lent-out robot: its next leg is routed once (extra legs spliced in front of it), then it is nudged and slowed by this frame's yielding. Never while it works (an act or a zero-length leg keeps its own time). */
    if (!glue.on()) return dt; let L = e.legs[e.i], w = null; if (!L) return dt;
    if (!L.tr) { try { w = glue.world(); } catch (x) { w = null; } L.tr = true; if (w) { const pl = glue.planR({ x: e.x, z: e.z }, L, w); glue.stats.plans++; if (!pl) glue.stats.fallback++; else if (pl.length > 1) e.legs.splice(e.i, 0, ...pl.slice(0, -1).map(p => ({ x: p.x, z: p.z, tr: true, mid: true }))); } }
    L = e.legs[e.i]; if (!L || hypot(L.x - e.x, L.z - e.z) <= 1e-6) return dt;
    const f = glue.f; if (!f || !glue.fresh || !glue.fresh[i] || !(i in f)) return dt; glue.fresh[i] = false;   /* no frame since the last call (the camp routine paused): no yielding, never a stale 0 */
    if (f.replan[i] && glue.robots) { let k = e.i; while (k < e.legs.length && e.legs[k].mid) k++; const real = e.legs[k]; let w2 = null; try { w2 = glue.world(); } catch (x) { w2 = null; }
      if (real && w2) { const others = glue.robots.filter((o, j) => j !== i && hypot(o.x - e.x, o.z - e.z) > .96).map(o => ({ x: o.x, z: o.z, r: glue.radius + .1 })), pl = glue.planR({ x: e.x, z: e.z }, real, { circles: w2.circles.concat(others), walkable: w2.walkable }); glue.stats.plans++;
        if (pl) { e.legs.splice(e.i, k - e.i, ...pl.slice(0, -1).map(p => ({ x: p.x, z: p.z, tr: true, mid: true }))); glue.stats.replans = (glue.stats.replans || 0) + 1; glue.rc = glue.rc || {}; if ((glue.rc[i] = (glue.rc[i] || 0) + 1) >= 2) { glue.rc[i] = 0; glue.off[i] = 4; } } else { glue.off[i] = 3; glue.stats.fallback++; } } }
    if (glue.off && glue.off[i] > 0) return dt;
    const nd = f.nudge[i]; if (nd && (nd.dx || nd.dz)) { e.x += nd.dx; e.z += nd.dz; } return dt * f[i]; },
};
/* the page world: the page's own exclusion circles (S.ex) minus the one big "keep building out of the yard" circle, plus the yard's real footprints: each bay shed (r .95, its door faces the open front), each heap pile (r .55),
   the bench (r .8), each stock store (r .9) and the lantern post (r .3). They are also appended to S.ex once, so every later reader of S.ex (custody routes, placement scans) sees them. */
const dressSettled = () => { try { const D = root.__dress; return !!(D && D.ready() && D.settled()); } catch (e) { return false; } };
glue.attach = function (api) {
  let key = '', cache = null;
  glue.head = api.head || null;
  glue.world = function () {
    const S = api.spots(), L = api.layout(); if (!S || !S.S || !L || !L.YP) return null; const ex = S.S.ex, YP = L.YP, Y = L.Y || {}, k = ex.length + ':' + (L.stores ? L.stores.length : 0) + ':' + (dressSettled() ? 1 : 0); if (cache && key === k) return cache;
    if (!ex.some(c => c.own)) { const own = [];   /* re-added if the page ever rebuilds S.ex */
      YP.bays.forEach(b => own.push({ x: b.x, z: b.z, r: .95, exit: { x: b.fx - b.x, z: b.fz - b.z }, own: 'bay' })); (YP.piles || []).forEach(p => own.push({ x: p.x, z: p.z, r: .55, own: 'heap' }));
      if (YP.bench) own.push({ x: YP.bench.x, z: YP.bench.z, r: .8, own: 'bench' }); (L.stores || []).forEach(s => own.push({ x: s.x, z: s.z, r: .9, own: 'store' })); if (L.post) own.push({ x: L.post.x, z: L.post.z, r: .3, own: 'post' });
      own.forEach(o => ex.push(o)); }
    /* the dressing's solid props (the lean-to's workbench, lantern posts, crates, drums, bags, coils) are footprints too, once the dressing has settled: ONE list for the router, the yield and the crew */
    if (!ex.some(c => c.own === 'dress')) { try { const D = root.__dress, P = dressSettled() && D.plan(); if (P && P.solid) P.solid.forEach(q => { if (fin(q.x) && fin(q.z) && fin(q.r)) ex.push({ x: q.x, z: q.z, r: q.r, own: 'dress' }); }); } catch (e) { /* no dressing */ } }
    const ap = YP.apron, circles = ex.filter(c => !(c.r === 8.5 && ((Y.x !== undefined && Math.abs(c.x - Y.x) < .01 && Math.abs(c.z - Y.z) < .01) || (ap && hypot(c.x - ap.x, c.z - ap.z) < 6))));
    cache = { circles, walkable: (x, z) => api.H(x, z) >= api.tide() + .25 }; key = k; return cache; };
  return true;
};
function _stepOn(list, dt) { const f = glue.Y.step(list, dt); if (!f) return null; const m = {}; for (let k = 0; k < list.length; k++) m[list[k].id] = f[k]; m.nudge = {}; for (let k = 0; k < list.length; k++) m.nudge[list[k].id] = f.nudge[k]; m.replan = {}; for (let k = 0; k < list.length; k++) m.replan[list[k].id] = f.replan[k]; return m; }

glue.dressSettled = dressSettled;
const API = { plan, createYield, yieldStep, glue, MARGIN, HARD, WAIT_MAX };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_TRAFFIC = Object.assign(root.LI_TRAFFIC || {}, API);
})(typeof window !== 'undefined' ? window : globalThis);
