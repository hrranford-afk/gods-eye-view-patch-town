/* THE ISLAND SITE PLAN, checked (g-plan-1). Run: node games/living-islands/plan/tests/test_plan.js
   Reads plan/island_plan.js (what builders use), atlas/island_plan.json (the plan with its obstacle cells) and atlas/island_survey.json
   (the ground read from the real page by tests/island-survey.js). Checks, independently of the builder's own search:
   1 plot(name) gives every plot, the module's plots are the json's plots; unknown names give null; a copy is returned (callers cannot change the plan)
   2 no two plots overlap (every kind, wild areas included)
   3 every NEW plot is clear of every obstacle cell (0.25 m samples, with the plot's own clearance), except the kinds it says it clears (the orchard: shrubs)
   4 every NEW plot except the shore landing stands above the safe tide line everywhere (0.5 m samples)
   5 every NEW plot is within its slope: overall grade (least-squares plane) under its limit, no 1 m cell steeper than its cell limit
   6 the barge landing runs from the water (below 0 m) up onto dry ground (above the safe tide line)
   7 the glass road: every stretch is clear of obstacle cells along its centre line except robot lanes it crosses, and stays out of plots it does not serve */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const P = require('../island_plan.js');
const PL = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/island_plan.json'), 'utf8'));
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/island_survey.json'), 'utf8'));
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (process.env.VERBOSE) console.log('PASS ' + m); };
const g = S.grid, N = g.n, hI = (i, j) => g.h[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
const H = (x, z) => { const fx = x - g.x0, fz = z - g.z0, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j; return (hI(i, j) * (1 - a) + hI(i + 1, j) * a) * (1 - b) + (hI(i, j + 1) * (1 - a) + hI(i + 1, j + 1) * a) * b; };
const cellSlope = (x, z) => { const i = Math.round(x - g.x0), j = Math.round(z - g.z0); return Math.hypot((hI(i + 1, j) - hI(i - 1, j)) / 2, (hI(i, j + 1) - hI(i, j - 1)) / 2); };
const O = PL.obstacles, ids = Buffer.from(O.ids, 'base64');
const obstAt = (x, z) => { const i = Math.floor((x - O.x0) / O.cell), j = Math.floor((z - O.z0) / O.cell); if (i < 0 || j < 0 || i >= O.w || j >= O.d) return null; const k = ids[j * O.w + i]; return k ? O.tags[k - 1] : null; };
const samples = (p, step) => { const out = []; for (let u = -p.w / 2; u <= p.w / 2 + 1e-6; u += step) for (let v = -p.d / 2; v <= p.d / 2 + 1e-6; v += step) out.push(P.toWorld(p, u, v)); return out; };
const R = PL.rules;

/* 1 */
const all = P.plots(), J = PL.plots;
ok(all.length === J.length && all.length >= 15, 'the module has the json plots (' + all.length + ')');
for (const q of J) { const p = P.plot(q.name); ok(p && ['x', 'z', 'w', 'd', 'heading', 'kind'].every(k => p[k] === q[k]), 'plot("' + q.name + '") matches the json'); }
ok(P.plot('no such plot') === null, 'an unknown plot name gives null');
{ const a = P.plot('stone store'); a.x += 100; ok(P.plot('stone store').x !== a.x, 'plot() returns a copy'); }
for (const name of ['camp', 'crab workshop', 'stone store', 'solar shed', 'lookout', 'bird hide', 'garden 1', 'tree nursery', 'orchard', 'barge landing'])
  ok(!!P.plot(name), 'the plan has a plot for "' + name + '"');
ok(P.plots('wild').length >= 2, 'the plan leaves wild areas (' + P.plots('wild').map(p => p.name).join(', ') + ')');
{ const s = P.plot('stone store'); ok(Math.min(s.w, s.d) >= 9 && Math.max(s.w, s.d) >= 10, 'the stone store plot holds its 8 x 9 m work area with a margin (' + s.w + ' x ' + s.d + ')'); }
/* the geometry helpers themselves */
{ const a = { x: 0, z: 0, w: 4, d: 2, heading: 0 }; ok(P.contains(a, 1.9, .9) && !P.contains(a, 2.1, 0) && P.contains(a, 2.1, 0, .2), 'contains() with and without margin');
  ok(P.overlaps(a, { x: 3, z: 0, w: 4, d: 2, heading: 0 }) && !P.overlaps(a, { x: 4.1, z: 0, w: 4, d: 2, heading: 0 }), 'overlaps() side by side');
  ok(!P.overlaps(a, { x: 3.3, z: 2.3, w: 2, d: 2, heading: Math.PI / 4 }) && P.overlaps(a, { x: 2.5, z: 1.5, w: 2, d: 2, heading: Math.PI / 4 }), 'overlaps() with a turned rectangle'); }
/* 2 */
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) ok(!P.overlaps(all[i], all[j]), 'plots do not overlap: ' + all[i].name + ' / ' + all[j].name);
/* 3..6 */
for (const q of J.filter(p => p.kind === 'new')) {
  const p = P.plot(q.name), lim = q.limits || {}, clear = lim.clearM === undefined ? R.clearance : lim.clearM, big = Object.assign({}, p, { w: p.w + 2 * clear, d: p.d + 2 * clear });
  let hit = null; for (const s of samples(big, .25)) { const t = obstAt(s[0], s[1]); if (t && !(q.clears || []).includes(t)) { hit = t + ' at ' + s.map(v => v.toFixed(1)); break; } }
  ok(!hit, q.name + ' is clear of obstacles by ' + clear + ' m' + (hit ? ' (hits ' + hit + ')' : ''));
  if (q.shore) { const hs = samples(p, .5).map(s => H(s[0], s[1])); ok(Math.min(...hs) < 0 && Math.max(...hs) >= R.tideSafe, q.name + ' runs from the water (' + Math.min(...hs).toFixed(2) + ' m) to dry ground (' + Math.max(...hs).toFixed(2) + ' m)'); continue; }
  const low = Math.min(...samples(p, .5).map(s => H(s[0], s[1]))); ok(low >= R.tideSafe, q.name + ' is above the safe tide line ' + R.tideSafe + ' m everywhere (lowest ' + low.toFixed(2) + ')');
  let n2 = 0, sx = 0, sz = 0, sh = 0, sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0, steep = 0;
  for (const s of samples(p, 1)) { const x = s[0] - p.x, z = s[1] - p.z, h = H(s[0], s[1]); n2++; sx += x; sz += z; sh += h; sxx += x * x; szz += z * z; sxz += x * z; sxh += x * h; szh += z * h; }
  for (const s of samples(p, .5)) steep = Math.max(steep, cellSlope(s[0], s[1]));
  const a11 = sxx - sx * sx / n2, a22 = szz - sz * sz / n2, a12 = sxz - sx * sz / n2, b1 = sxh - sx * sh / n2, b2 = szh - sz * sh / n2, det = a11 * a22 - a12 * a12, grade = Math.hypot((b1 * a22 - b2 * a12) / det, (a11 * b2 - a12 * b1) / det);
  ok(grade * 100 < lim.gradePct, q.name + ' overall grade ' + (grade * 100).toFixed(1) + ' % is under ' + lim.gradePct + ' %');
  ok(steep * 100 < lim.cellPct, q.name + ' steepest 1 m cell ' + (steep * 100).toFixed(1) + ' % is under ' + lim.cellPct + ' %');
  ok(lim.gradePct <= 8 || ['lookout', 'orchard'].includes(q.name), q.name + ' uses the 8 % rule (only the lookout on posts and the orchard may be steeper)'); }
/* 7 */
for (const r of P.roads()) { let bad = null; const pts = r.points, target = P.plot(r.to);
  for (let k = 1; k < pts.length && !bad; k++) { const a = pts[k - 1], b = pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / .25));
    for (let t = 0; t <= m && !bad; t++) { const x = a[0] + (b[0] - a[0]) * t / m, z = a[1] + (b[1] - a[1]) * t / m, o = obstAt(x, z);
      if (o && !/robot lane|robot work site|^find|robot yard|camp/.test(o) && !(target && P.contains(target, x, z, 0)) && !P.contains(P.plot('camp'), x, z, 0)) bad = o + ' at ' + x.toFixed(1) + ',' + z.toFixed(1);
      for (const p of all) if (p.kind === 'new' && p.name !== r.to && P.contains(p, x, z, 0)) bad = 'crosses plot ' + p.name; } }
  ok(!bad, 'the road to ' + r.to + ' (' + r.width + ' m) keeps clear' + (bad ? ': ' + bad : '')); }
console.log((fails ? 'FAILED ' : 'ok ') + (n - fails) + '/' + n);
process.exit(fails ? 1 : 0);
