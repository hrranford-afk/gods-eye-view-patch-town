/* P1 PROPS check (CAIRN). The floor for the props piece: never edit it. Spec: pieces/props/README.md
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/props/check.js   -> last line RESULT PASS */
const H = require('../lib/harness.js');
const PROPS = { hoe: [1.0, 1.6], rake: [1.0, 1.6], driver: [0.15, 0.45], grip: [0.10, 0.40], flower_pot: [0.12, 0.40] };
const NAMES = Object.keys(PROPS);
H.check('props', async (t, { page }) => {
  const dur = await H.common(t, page, { objects: NAMES.concat(['table']), budget: { triangles: 60000, drawCalls: 150 } });
  t.ok(dur > 0, 'the piece has a timeline (__piece.duration > 0)');
  await page.evaluate(() => __piece.seek(0));
  for (const n of NAMES) {
    const s = await page.evaluate(n => __H.size(n), n);
    t.range(s ? Math.max(...s) : -1, PROPS[n][0], PROPS[n][1], `${n} longest side in metres`);
    t.range(await page.evaluate(n => __H.tris(n), n), 1, 1500, `${n} triangles (detailed version, at most 1500)`);
    t.ok(await page.evaluate(n => { const o = __H.get(n); let h = false; o && o.traverse(c => { if (c !== o && /^hold/.test(c.name)) h = true; }); return h; }, n), `${n} has a child named hold... (where the robot grips it)`);
  }
  // resting, not floating and not sunk: lowest point of each prop within 10 mm above the table top
  const tableTop = await page.evaluate(() => __H.aabb('table').max[1]);
  for (const n of NAMES) t.range(await page.evaluate(n => __H.aabb(n).min[1], n) - tableTop, -0.002, 0.01, `${n} rests on the table (gap in metres)`);
  // order of actions
  const log = await page.evaluate(() => { __piece.seek(__piece.duration); return __piece.log(); });
  const names = log.map(l => l.name);
  t.ok(H.inOrder(names, ['turntable'].concat(NAMES.map(n => 'closeup:' + n))), 'actions in order: turntable, then close-ups hoe, rake, driver, grip, flower_pot (log: ' + names.join(', ') + ')');
  // the turntable really turns: the hoe goes round and comes back
  const turn = log.find(l => l.name === 'turntable'), next = log[log.indexOf(turn) + 1];
  if (turn && next) {
    const pts = await page.evaluate(([a, b]) => { const out = []; for (let i = 0; i <= 8; i++) { __piece.seek(a + (b - a) * i / 8 - (i === 8 ? 1e-3 : 0)); out.push(__H.center('hoe')); } return out; }, [turn.t, next.t]);
    const far = Math.max(...pts.map(p => Math.hypot(p[0] - pts[0][0], p[2] - pts[0][2])));
    t.ok(far > 0.1, `turntable moves the props round (hoe centre moved up to ${far.toFixed(3)} m)`);
  } else t.ok(false, 'turntable step found with a step after it');
  // each close-up: the camera looks at that prop from near enough to see it
  for (const n of NAMES) {
    const i = log.findIndex(l => l.name === 'closeup:' + n);
    if (i < 0 || !log[i + 1]) { t.ok(false, `close-up of ${n} found`); continue; }
    const v = await page.evaluate(([a, b, n]) => { __piece.seek((a + b) / 2); return __H.view(n); }, [log[i].t, log[i + 1].t, n]);
    t.ok(v && v.inView && v.dist <= Math.max(1.0, 4 * v.longest), `close-up of ${n}: in view and near (camera ${v ? v.dist.toFixed(2) : '?'} m away)`);
  }
  // nothing passes through anything, all through the piece; nothing below the ground
  const cross = await H.sample(page, dur, Math.max(0.1, dur / 120), `return { x: __H.cross(${JSON.stringify(NAMES.concat(['table']))}), low: Math.min(...${JSON.stringify(NAMES)}.map(n => __H.aabb(n) ? __H.aabb(n).min[1] : 0)) };`);
  const bad = cross.filter(s => s.v.x.length);
  t.ok(bad.length === 0, 'no prop passes through another or the table' + (bad.length ? ` (first at t=${bad[0].t}: ${JSON.stringify(bad[0].v.x[0])})` : ''));
  t.ok(cross.every(s => s.v.low >= -0.002), 'nothing goes below the ground');
  // limits: an unknown prop is refused
  const r = await page.evaluate(() => __piece.act('closeup', { prop: 'spade' }));
  t.ok(r && r.ok === false && r.reason, 'act("closeup", spade) is refused with a reason');
});
