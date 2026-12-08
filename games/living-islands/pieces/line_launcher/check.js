/* P3 LINE LAUNCHER check (CAIRN). The floor for the line launcher piece: never edit it. Spec: pieces/line_launcher/README.md
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/line_launcher/check.js   -> last line RESULT PASS */
const H = require('../lib/harness.js');
const SOLIDS = ['bag', 'beam', 'tank', 'launcher'];
const HIT = ['pump', 'aim', 'fire', 'bag_over', 'tie_rope', 'pull_through'];
const MISS = ['pump', 'aim', 'fire', 'miss', 'retrieve', 'fire', 'bag_over', 'tie_rope', 'pull_through'];
const DT = 0.02;
async function run(t, page, label, order) {
  const dur = await page.evaluate(() => +__piece.duration);
  const log = await page.evaluate(() => { __piece.seek(__piece.duration); return __piece.log(); });
  const names = log.map(l => l.name);
  t.ok(H.inOrder(names, order), `${label}: actions in order ${order.join(' > ')} (log: ${names.join(', ')})`);
  const S = await H.sample(page, dur, DT, `const s = __piece.state(), b = __H.aabb('bag'), m = __H.aabb('beam');
    return { p: s.pressure, mx: s.maxPressure, over: s.ropeOverBeam, c: b ? b.min.map((v,i)=>(v+b.max[i])/2) : null, low: b ? b.min[1] : null, top: m ? m.max[1] : null, mz: m ? (m.min[2]+m.max[2])/2 : null,
      x: __H.cross(${JSON.stringify(SOLIDS)}, ['bag|launcher']), cur: (__piece.log().slice(-1)[0] || {}).name };`);
  const ok = S.every(s => s.v.c);
  t.ok(ok, `${label}: the bag exists all through`); if (!ok) return;
  // pressure: never above the limit, rises only while pumping, falls when fired
  t.ok(S.every(s => s.v.p <= s.v.mx + 1e-9), `${label}: pressure never above the tank limit`);
  const rise = S.find((s, i) => i > 0 && s.v.p > S[i - 1].v.p + 1e-6 && s.v.cur !== 'pump' && S[i - 1].v.cur !== 'pump');
  t.ok(!rise, `${label}: pressure rises only while pumping (no air from nowhere)` + (rise ? ` (t=${rise.t}, during ${rise.v.cur})` : ''));
  // free flight: when the bag flies it falls at g (no magic carrying it over)
  let n = 0, badA = null, jump = null;
  for (let i = 1; i < S.length - 1; i++) {
    const a = S[i - 1].v.c, b = S[i].v.c, c = S[i + 1].v.c;
    const mv1 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), mv2 = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
    if (mv1 / DT > 25 && !jump) jump = S[i].t; // faster than any throw here: a jump
    if (S[i].v.cur !== 'fire' || S[i - 1].v.cur !== 'fire' || S[i + 1].v.cur !== 'fire') continue;
    if (mv1 < 1e-4 || mv2 < 1e-4 || S[i - 1].v.low < 0.01 || S[i].v.low < 0.01 || S[i + 1].v.low < 0.01) continue;
    if (Math.abs(b[2] - a[2]) < 1e-4) continue; // not flying forward (being carried down or lifted)
    n++; const ay = (c[1] - 2 * b[1] + a[1]) / (DT * DT);
    if ((ay < -11.5 || ay > -8.0) && !badA) badA = { t: S[i].t, ay: +ay.toFixed(2) };
  }
  t.ok(n >= 10 && !badA, `${label}: in flight the bag falls at g (8..11.5 m/s2) over ${n} samples` + (badA ? ` (t=${badA.t}: ${badA.ay})` : ''));
  t.ok(!jump, `${label}: the bag never jumps (faster than 25 m/s)` + (jump ? ` (t=${jump})` : ''));
  const xs = S.find(s => s.v.x.length);
  t.ok(!xs, `${label}: the bag never passes through the beam, tank or launcher` + (xs ? ` (t=${xs.t}: ${JSON.stringify(xs.v.x[0])})` : ''));
  t.ok(S.every(s => s.v.low >= -0.002), `${label}: the bag never goes below the ground`);
  // the throw that counts goes OVER the beam: where its centre crosses the beam line, its lowest point is above the beam top
  const hits = [];
  for (let i = 1; i < S.length; i++) { const a = S[i - 1].v, b = S[i].v; if (a.c[2] < a.mz && b.c[2] >= b.mz) hits.push(Math.min(a.low, b.low) - b.top); }
  t.ok(hits.length >= 1 && hits[hits.length - 1] > 0, `${label}: the last throw crosses the beam line above the beam (clearance ${hits.length ? hits[hits.length - 1].toFixed(3) : 'none'} m)`);
  if (label === 'miss') t.ok(hits.length < 2 || hits[0] <= 0, 'miss: the first throw did not go over the beam');
  t.ok(S[S.length - 1].v.over === true, `${label}: in the end the rope is over the beam`);
  const L = await page.evaluate(() => { __piece.seek(__piece.duration); return __piece.ledger(); });
  t.ok(L && L.used >= 3 && Math.abs(L.used - (L.made + L.offcuts + L.staged)) < 1e-9, `${label}: ledger counts bag, messenger, rope and balances`);
}
H.check('line_launcher', async (t, { page }) => {
  const dur = await H.common(t, page, { objects: SOLIDS.concat(['messenger', 'rope']), budget: { triangles: 100000, drawCalls: 150 } });
  t.ok(dur > 0, 'the piece has a timeline');
  await page.evaluate(() => __piece.seek(0));
  const top = await page.evaluate(() => __H.aabb('beam').max[1]);
  t.range(top, 2.0, 3.0, 'beam top height (m) (shed headers at 2.2 m)');
  const bs = await page.evaluate(() => __H.size('bag')) || [0];
  t.range(Math.max(...bs), 0.06, 0.25, 'throw bag longest side (m)');
  const ts = await page.evaluate(() => __H.size('tank')) || [0];
  t.range(Math.max(...ts), 0.3, 1.2, 'air tank longest side (m)');
  const p0 = await page.evaluate(() => { __piece.seek(0); return __piece.state().pressure; });
  t.ok(p0 < 1, 'the tank starts empty (pressure under 1 bar)');
  const r1 = await page.evaluate(() => { __piece.seek(0); return __piece.act('fire'); });
  t.ok(r1 && r1.ok === false && r1.reason, 'firing with an empty tank is refused');
  const r2 = await page.evaluate(() => __piece.act('pump', { bar: __piece.state().maxPressure + 1 }));
  t.ok(r2 && r2.ok === false && r2.reason, 'pumping over the tank limit is refused');
  await run(t, page, 'hit', HIT);
  await page.evaluate(() => { __piece.reset({ miss: true }); __piece.seek(0); });
  await run(t, page, 'miss', MISS);
});
