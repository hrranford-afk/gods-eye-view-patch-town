/* P2 WINCH check (CAIRN). The floor for the winch piece: never edit it. Spec: pieces/winch/README.md
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/winch/check.js   -> last line RESULT PASS */
const H = require('../lib/harness.js');
const LEGS = ['leg_1', 'leg_2', 'leg_3'], ANCH = [1, 2, 3, 4, 5, 6].map(i => 'anchor_' + i);
const SOLIDS = ['load', 'drum', 'brake', 'drive', 'winch_frame'].concat(LEGS);
const ORDER = ['anchors_set', 'thread_rope', 'dock_drive', 'hook_sling', 'take_slack', 'trial_lift', 'trial_pause', 'check_anchors', 'lift', 'hold'];
H.check('winch', async (t, { page }) => {
  const dur = await H.common(t, page, { objects: SOLIDS.concat(['head_pulley'], ANCH), budget: { triangles: 100000, drawCalls: 150 } });
  t.ok(dur > 0, 'the piece has a timeline');
  await page.evaluate(() => __piece.seek(0));
  // sizes
  const head = await page.evaluate(() => __H.aabb('head_pulley'));
  t.range(head ? head.max[1] : -1, 2.6, 3.6, 'A-frame head pulley top height (m)');
  const ds = await page.evaluate(() => __H.size('drum')) || [0, 0, 0];
  const sorted = ds.slice().sort((a, b) => a - b);
  t.range(sorted[0], 0.15, 0.40, 'drum diameter (m)'); t.range(sorted[2], 0.20, 0.60, 'drum length (m)');
  for (const l of LEGS) t.range(Math.max(...(await page.evaluate(n => __H.size(n), l) || [0])), 2.6, 4.5, `${l} length (m)`);
  const load0 = await page.evaluate(() => __H.aabb('load'));
  t.range(load0 ? load0.min[1] : -1, -0.002, 0.01, 'load starts on the ground (m)');
  // order
  const log = await page.evaluate(() => { __piece.seek(__piece.duration); return __piece.log(); });
  const names = log.map(l => l.name), at = n => { const i = names.indexOf(n); return i < 0 ? null : [log[i].t, i + 1 < log.length ? log[i + 1].t : dur]; };
  t.ok(H.inOrder(names, ORDER), 'actions in order: ' + ORDER.join(' > ') + ' (log: ' + names.join(', ') + ')');
  // sample the whole piece every 0.05 s, measuring from outside
  const S = await H.sample(page, dur, 0.05, `const s = __piece.state(), b = __H.aabb('load'), L = __piece.ledger();
    return { a: s.drumAngle, brake: s.brake, rd: s.ropeOnDrum, ro: s.ropeOut, rt: s.ropeTotal, y: b ? b.min[1] : null, cx: b ? (b.min[0]+b.max[0])/2 : 0, cz: b ? (b.min[2]+b.max[2])/2 : 0,
      x: __H.cross(${JSON.stringify(SOLIDS)}, ${JSON.stringify(['drum|brake', 'drum|winch_frame', 'brake|winch_frame', 'drive|winch_frame', 'leg_1|leg_2', 'leg_1|leg_3', 'leg_2|leg_3'])}), ok: L ? (Math.abs(L.used-(L.made+L.offcuts+L.staged))<1e-9 && Math.abs(L.dug-(L.back+L.heaps))<1e-6) : false };`);
  const y0 = S[0].v.y;
  // brake: never slips, and is on whenever the drum is stopped (0.5 s grace to start or stop)
  let slip = null, idle = 0, idleBad = null, magic = null;
  for (let i = 1; i < S.length; i++) {
    const p = S[i - 1].v, c = S[i].v, turned = Math.abs(c.a - p.a) > 1e-4;
    if (turned && p.brake && c.brake && !slip) slip = S[i].t;
    idle = (!turned && !c.brake) ? idle + 0.05 : 0; if (idle > 0.5 + 1e-9 && !idleBad) idleBad = S[i].t;
    if (Math.abs(c.y - p.y) > 0.002 && !turned && !magic) magic = S[i].t;
  }
  t.ok(slip === null, 'the drum never turns while the brake is on' + (slip !== null ? ` (at t=${slip})` : ''));
  t.ok(idleBad === null, 'brake on whenever the drum is stopped (0.5 s grace)' + (idleBad !== null ? ` (off and stopped at t=${idleBad})` : ''));
  t.ok(magic === null, 'the load only moves when the drum turns (no magic)' + (magic !== null ? ` (moved at t=${magic})` : ''));
  t.ok(S.every(s => Math.abs(s.v.rd + s.v.ro - s.v.rt) < 0.001), 'rope counted: on drum + paid out = total, always');
  const lifted = S.find(s => s.v.y - y0 > 0.1), maxH = Math.max(...S.map(s => s.v.y - y0));
  t.range(maxH, 0.5, 3.0, 'the load is lifted in the end (m)');
  // trial lift 50 mm and pause at least 2 s, brake on, before it goes higher
  const tp = at('trial_pause');
  if (tp) {
    const inP = S.filter(s => s.t >= tp[0] + 0.05 && s.t <= tp[1] - 0.05);
    t.ok(tp[1] - tp[0] >= 2, `trial pause lasts at least 2 s (${(tp[1] - tp[0]).toFixed(2)} s)`);
    t.ok(inP.length > 0 && inP.every(s => Math.abs(s.v.y - y0 - 0.05) <= 0.01), 'during the trial pause the load hangs 50 mm (+-10) off the ground');
    t.ok(inP.length > 0 && inP.every(s => s.v.brake), 'brake on through the whole trial pause');
    t.ok(!lifted || lifted.t > tp[1] - 0.05, 'the load goes no higher than the trial lift before the pause is over');
  } else { t.ok(false, 'trial_pause step found'); }
  t.ok(S.every(s => Math.hypot(s.v.cx - S[0].v.cx, s.v.cz - S[0].v.cz) < 0.1), 'no side pull: load stays within 0.1 m of its line');
  const xs = S.find(s => s.v.x.length);
  t.ok(!xs, 'nothing passes through anything (load, drum, brake, drive, frame, legs)' + (xs ? ` (t=${xs.t}: ${JSON.stringify(xs.v.x[0])})` : ''));
  t.ok(S.every(s => s.v.ok), 'ledger balances at every moment (used = made + offcuts + staged; dirt dug = back + heaps)');
  const led = await page.evaluate(() => { __piece.seek(__piece.duration); return __piece.ledger(); });
  t.ok(led && led.used >= 7, `ledger counts the 6 ground screws and the sling (used ${led ? led.used : '?'})`);
  // limits
  const mid = log.find(l => l.name === 'lift');
  const r1 = await page.evaluate(t => { __piece.seek(t); return __piece.act('unhook'); }, mid ? mid.t + 1 : dur);
  t.ok(r1 && r1.ok === false && r1.reason, 'unhooking the sling while the load is up is refused');
  const r2 = await page.evaluate(() => __piece.act('lift', { kg: 1000 }));
  t.ok(r2 && r2.ok === false && r2.reason, 'a 1000 kg lift is refused (over the rig rating)');
  const r3 = await page.evaluate(t => { __piece.seek(t); const r = __piece.act('stop_drive'); return { r, brake: __piece.state().brake }; }, mid ? mid.t + 1 : dur);
  t.ok(r3.r && r3.r.ok && r3.brake === true, 'stop_drive mid-lift: brake is on at once');
});
