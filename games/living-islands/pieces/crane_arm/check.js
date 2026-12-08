/* P4 CRANE ARM check (CAIRN). The floor for the crane arm piece: never edit it. Spec: pieces/crane_arm/README.md
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/crane_arm/check.js   -> last line RESULT PASS */
const H = require('../lib/harness.js');
const OR = [1, 2, 3, 4].map(i => 'outrigger_' + i), FEET = [1, 2, 3, 4].map(i => 'foot_' + i);
const SOLIDS = ['crab_body', 'arm_fixed', 'arm_slide', 'tip', 'target'].concat(OR, FEET);
const ALLOW = ['arm_fixed|arm_slide', 'arm_slide|tip'].concat(OR.map(o => 'crab_body|' + o), OR.map((o, i) => o + '|' + FEET[i]), FEET.map(f => 'crab_body|' + f));
const ORDER = ['outriggers_down', 'unfold_arm', 'extend', 'reach_target', 'retract', 'fold_arm', 'outriggers_up'];
H.check('crane_arm', async (t, { page }) => {
  const dur = await H.common(t, page, { objects: SOLIDS.concat(['crab', 'mount']), budget: { triangles: 100000, drawCalls: 150 } });
  t.ok(dur > 0, 'the piece has a timeline');
  // travel: folded over the shell, at most 0.62 m high
  const crab0 = await page.evaluate(() => { __piece.seek(0); return __H.aabb('crab'); });
  t.range(crab0 ? crab0.max[1] : 9, 0, 0.64, 'folded for travel: crab with arm at most 0.62 m high (+20 mm)');
  const fx = await page.evaluate(() => __H.size('arm_fixed')) || [0];
  t.near(Math.max(...fx), 1.0, 0.1, 'fixed arm section length (m)');
  const log = await page.evaluate(() => { __piece.seek(__piece.duration); return __piece.log(); });
  const names = log.map(l => l.name);
  t.ok(H.inOrder(names, ORDER), 'actions in order: ' + ORDER.join(' > ') + ' (log: ' + names.join(', ') + ')');
  const S = await H.sample(page, dur, 0.05, `const c = (n) => __H.center(n), m = c('mount'), tp = c('tip'), tb = __H.aabb('tip');
    const feet = ${JSON.stringify(FEET)}.map(f => __H.aabb(f)), fc = feet.map(b => b ? b.min.map((v,i)=>(v+b.max[i])/2) : null);
    const ext = fc.every(Boolean) ? Math.max(Math.max(...fc.map(p=>p[0]))-Math.min(...fc.map(p=>p[0])), Math.max(...fc.map(p=>p[2]))-Math.min(...fc.map(p=>p[2]))) : 0;
    const lows = ${JSON.stringify(SOLIDS)}.map(n => __H.aabb(n)).filter(Boolean).map(b => b.min[1]);
    return { reach: m && tp ? Math.hypot(tp[0]-m[0], tp[2]-m[2]) : null, tipH: tp ? tp[1] : null, tipLow: tb ? tb.min[1] : null, down: feet.every(b => b && b.min[1] <= 0.01), span: ext,
      low: Math.min(...lows), tgt: tp && c('target') ? Math.hypot(...tp.map((v,i)=>v-c('target')[i])) : 99, park: m && c('target') ? Math.hypot(m[0]-c('target')[0], m[2]-c('target')[2]) : 99,
      x: __H.cross(${JSON.stringify(SOLIDS)}, ${JSON.stringify(ALLOW)}), cur: (__piece.log().slice(-1)[0] || {}).name };`);
  t.ok(S.every(s => s.v.reach !== null), 'mount and tip exist all through');
  const maxReach = Math.max(...S.map(s => s.v.reach || 0));
  t.range(maxReach, 0, 2.65, 'reach never more than 2.6 m (+50 mm), measured mount to tip');
  const high = S.filter(s => s.v.tipH > 0.75);
  t.ok(high.length > 0, 'the arm works high (tip above 0.75 m) at some time');
  const bad = high.find(s => !s.v.down);
  t.ok(!bad, 'all 4 outrigger feet on the ground whenever the tip is above 0.75 m' + (bad ? ` (not at t=${bad.t})` : ''));
  const dep = S.filter(s => s.v.down);
  t.ok(dep.length > 0 && dep.every(s => Math.abs(s.v.span - 1.5) <= 0.05), `outrigger span 1.50 m (+-50 mm) when down (${dep.length ? dep[0].v.span.toFixed(3) : 'never down'})`);
  const rt = log.find(l => l.name === 'reach_target'), rtEnd = rt && log[log.indexOf(rt) + 1];
  const atT = rt ? S.filter(s => s.t >= rt.t && s.t <= (rtEnd ? rtEnd.t : dur)) : [];
  t.ok(atT.length > 0 && atT.every(s => s.v.tgt <= 0.15), `during reach_target the tip is within 0.15 m of the target (${atT.length ? atT[0].v.tgt.toFixed(3) : '?'} m)`);
  t.ok(atT.length > 0 && atT.every(s => s.v.park <= 2.05), 'parked within 2.0 m of the high target (CAIRN: park within 2.0 m for high work)');
  const tg = await page.evaluate(() => __H.center('target'));
  t.ok(tg && tg[1] >= 2.0, 'the target is high work (2.0 m up or more)');
  const xs = S.find(s => s.v.x.length);
  t.ok(!xs, 'nothing passes through anything (body, arm, tip, outriggers, feet, target)' + (xs ? ` (t=${xs.t}: ${JSON.stringify(xs.v.x[0])})` : ''));
  t.ok(S.every(s => s.v.low >= -0.002), 'nothing goes below the ground');
  const end = S[S.length - 1].v;
  t.ok(end.tipH <= 0.75 && !end.down, 'at the end the arm is folded and outriggers are up');
  // load chart 20/16/12/10 kg at 1.0/1.5/2.0/2.6 m (atlas/crane_arm/CAIRN_GRADE.md)
  const mid = rt ? rt.t + 0.5 : dur / 2;
  const grid = [[20, 1.0, true], [21, 1.0, false], [16, 1.5, true], [17, 1.5, false], [12, 2.0, true], [13, 2.0, false], [10, 2.6, true], [11, 2.6, false], [15, 1.75, false], [1, 2.8, false]];
  const res = await page.evaluate(([mid, grid]) => { __piece.seek(mid); return grid.map(([kg, reach]) => __piece.act('lift', { kg, reach })); }, [mid, grid]);
  grid.forEach(([kg, r, ok], i) => t.ok(res[i] && (ok ? res[i].ok === true : (res[i].ok === false && !!res[i].reason)), `load chart: ${kg} kg at ${r} m ${ok ? 'allowed' : 'refused'}`));
  const up = await page.evaluate(() => { __piece.seek(0); return __piece.act('lift', { kg: 5, reach: 1.0 }); });
  t.ok(up && up.ok === false && up.reason, 'any lift with the outriggers up is refused');
});
