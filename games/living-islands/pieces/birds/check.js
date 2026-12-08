/* P6 BIRDS check (CAIRN). The floor for the birds piece: never edit it. Spec: pieces/birds/README.md
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/birds/check.js   -> last line RESULT PASS */
const H = require('../lib/harness.js');
const BIRDS = ['gannet_1', 'gannet_2', 'puffin_1', 'puffin_2'];
const SPAN = { gannet: [1.6, 2.0], puffin: [0.45, 0.65] };
const DT = 0.1;
H.check('birds', async (t, { page }) => {
  await page.evaluate(() => { __piece.reset({ trees: 3 }); __piece.seek(0); });
  const dur = await H.common(t, page, { objects: BIRDS.concat(['hide']), budget: { triangles: 100000, drawCalls: 150 } });
  t.ok(dur > 0, 'the piece has a timeline');
  const all = await page.evaluate(() => { const out = []; __piece.scene.traverse(o => { if (/^(gannet|puffin)_\d+$/.test(o.name)) out.push(o.name); }); return out; });
  t.ok(all.length >= 4, `at least 2 gannets and 2 puffins (${all.join(', ')})`);
  const st0 = await page.evaluate(() => { __piece.seek(0); return __piece.state(); });
  t.ok(st0 && st0.offshore === st0.total && st0.total === all.length, 'at the start every bird is offshore and counted (offshore = total = birds in the scene)');
  const R = st0 && st0.islandRadius || 0;
  t.range(R, 10, 2000, 'island radius from state() (m)');
  const S = await H.sample(page, dur, DT, `const N = ${JSON.stringify(all)}, hb = __H.aabb('hide'), hc = __H.center('hide'), s = __piece.state();
    return { s: { o: s.offshore, f: s.flying, l: s.landed, n: s.total }, hide: hb, hc,
      b: N.map(n => { const a = __H.aabb(n); if (!a) return null; const c = a.min.map((v,i)=>(v+a.max[i])/2), v = __H.view(n), sz = __H.size(n);
        return { c, low: a.min[1], d: Math.hypot(c[0]-hc[0], c[2]-hc[2]), inView: v ? v.inView : false, span: sz ? Math.max(...sz) : 0 }; }),
      x: __H.cross(N.concat(['hide'])) };`);
  // counted
  t.ok(S.every(s => s.v.s.o + s.v.s.f + s.v.s.l === s.v.s.n && s.v.s.n === all.length), 'birds counted all through: offshore + flying + landed = total');
  const end = S[S.length - 1].v;
  t.ok(end.s.l === all.length && end.s.f === 0, `at the end all have landed (${end.s.l} of ${all.length})`);
  all.forEach((n, k) => {
    const tr = S.map(s => ({ t: s.t, b: s.v.b[k] }));
    const first = tr.find(x => x.b);
    if (!first) { t.ok(false, `${n} appears`); return; }
    t.ok(first.b.d >= R + 150, `${n} first appears far out at sea (${first.b.d.toFixed(1)} m from the hide, want >= island radius + 150)`);
    t.ok(!first.b.inView, `${n} does not pop up where the camera is looking`);
    const kind = n.split('_')[0], spans = tr.filter(x => x.b).map(x => x.b.span);
    t.range(Math.max(...spans), SPAN[kind][0], SPAN[kind][1], `${n} wingspan (largest size seen, m)`);
    let fast = null, back = null;
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1].b, b = tr[i].b; if (!a || !b) { if (a && !b && !back) back = tr[i].t; continue; }
      const v = Math.hypot(b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]) / (tr[i].t - tr[i - 1].t || DT);
      if (v > 25 && !fast) fast = { t: tr[i].t, v: v.toFixed(1) };
      if (b.d > a.d + 0.5 && !back) back = tr[i].t;
    }
    t.ok(!fast, `${n} never faster than 25 m/s (no jumps)` + (fast ? ` (t=${fast.t}: ${fast.v} m/s)` : ''));
    t.ok(!back, `${n} keeps coming in along its path (never vanishes or turns back more than 0.5 m)` + (back ? ` (t=${back})` : ''));
    const last = tr[tr.length - 1].b;
    t.ok(last && last.d >= 3 && last.d <= 30, `${n} lands near the hide, outside the 3 m keep-out (${last ? last.d.toFixed(2) : '?'} m)`);
    t.ok(last && last.low >= -0.002 && last.low <= 0.05, `${n} stands on the ground at the end (lowest point ${last ? last.low.toFixed(3) : '?'} m)`);
    t.ok(tr.every(x => !x.b || x.b.low >= -0.002), `${n} never goes below the ground`);
  });
  const xs = S.find(s => s.v.x.length);
  t.ok(!xs, 'no bird passes through the hide or another bird' + (xs ? ` (t=${xs.t}: ${JSON.stringify(xs.v.x[0])})` : ''));
  // conditions (orders/jobs/L8): birds come only when the hide is built and there are 3 trees or more
  const none = await page.evaluate(() => { __piece.reset({ trees: 0 }); const out = []; for (let t = 0; t <= __piece.duration; t += 1) { __piece.seek(t); out.push(__piece.state().offshore === __piece.state().total); } __piece.reset({ trees: 3 }); __piece.seek(0); return out.every(Boolean); });
  t.ok(none, 'with no trees (reset({trees: 0})) no bird ever leaves the sea');
  const r = await page.evaluate(() => __piece.act('land', { x: 0.5, z: 0.5 }));
  t.ok(r && r.ok === false && r.reason, 'landing inside the hide keep-out is refused');
});
