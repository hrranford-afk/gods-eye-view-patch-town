/* P5 TREE check (CAIRN). The floor for the tree piece: never edit it. Spec: pieces/tree/README.md
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/pieces/tree/check.js   -> last line RESULT PASS */
const H = require('../lib/harness.js');
const grow = require('../../grow/grow.js');
const LOT = grow.getLot('shorepine'), STAGES = grow.STAGES;
function expected(d) { let i = STAGES.indexOf(LOT.startStage), p = 0; for (let k = 0; k < d; k++) { if (i >= 4) break; p++; if (p >= LOT.ticks[i]) { i++; p = 0; } } return STAGES[i]; }
const LOOK = `const tr = __H.get('tree'), b = __H.aabb('tree'); let cones = 0, low = 0, meshes = 0;
  tr && tr.traverse(o => { if (!o.isMesh) return; const p = __H.obb.box(o); if (!p) return; meshes++; if (/^cone/.test(o.name)) cones++;
    if (!/^root/.test(o.name)) low = Math.min(low, ...p.map(v => v.y)); });
  const s = __piece.state(); return { h: b ? b.max[1] : 0, fp: b ? [b.min[0], b.max[0], b.min[2], b.max[2]] : null, cones, low, meshes, day: s.day, stage: s.stage };`;
H.check('tree', async (t, { page }) => {
  await page.evaluate(() => { __piece.reset({ seed: 1 }); __piece.seek(0); });
  const dur = await H.common(t, page, { objects: ['tree', 'trunk'], budget: { triangles: 100000, drawCalls: 200 } });
  t.ok(dur >= 9, `the piece runs at least 9 game days (${dur} s; 1 s = 1 day)`);
  await page.evaluate(() => { __piece.reset({ seed: 1 }); __piece.seek(0); });
  t.range(await page.evaluate(() => __H.tris('tree')), 1, 5000, 'tree triangles (at most 5,000: many trees on an island)');
  const S = await H.sample(page, dur, 0.25, LOOK);
  const h0 = S[0].v.h, hEnd = S[S.length - 1].v.h;
  t.range(h0, 0.2, 0.8, 'planted sapling height on day 0 (m)');
  t.range(hEnd, 1.0, 6.0, 'height at the end (m)');
  const shrink = S.find((s, i) => i > 0 && s.v.h < S[i - 1].v.h - 1e-4);
  t.ok(!shrink, 'height never goes down' + (shrink ? ` (t=${shrink.t})` : ''));
  t.ok(S.every(s => s.v.low >= -0.002), 'nothing but the root ball below the ground');
  // stages follow the shore pine lot in grow/grow.js, one per game day (tick)
  const days = S.filter(s => Math.abs(s.t - Math.round(s.t)) < 1e-6);
  const wrong = days.find(s => s.v.stage !== expected(s.v.day) || s.v.day !== Math.round(s.t));
  t.ok(!wrong, 'state() day and stage follow grow.js shorepine ticks ' + JSON.stringify(LOT.ticks) + (wrong ? ` (t=${wrong.t}: day ${wrong.v.day} ${wrong.v.stage}, want day ${Math.round(wrong.t)} ${expected(Math.round(wrong.t))})` : ''));
  const early = S.find(s => s.v.stage !== 'harvestable' && s.v.cones > 0);
  t.ok(!early, 'no cones before the harvestable stage');
  t.ok(S.some(s => s.v.stage === 'harvestable' && s.v.cones > 0), 'cones show at the harvestable stage');
  const grew = days.filter((s, i) => i > 0 && s.v.h > days[i - 1].v.h + 0.01).length;
  t.ok(grew >= 5, `it really grows over the days (taller on ${grew} days)`);
  // varied shapes by seed; same seed = same tree
  const fin = [];
  for (const seed of [1, 2, 3, 1]) fin.push(await page.evaluate(([seed, body]) => { __piece.reset({ seed }); __piece.seek(__piece.duration); return new Function(body)(); }, [seed, LOOK]));
  const diff = (a, b) => Math.max(...a.fp.map((v, i) => Math.abs(v - b.fp[i])));
  t.ok(fin.every(f => f.fp), 'tree has a footprint for seeds 1, 2, 3');
  if (fin.every(f => f.fp)) {
    t.ok(diff(fin[0], fin[1]) > 0.05 && diff(fin[0], fin[2]) > 0.05 && diff(fin[1], fin[2]) > 0.05, `seeds 1, 2, 3 give different shapes (footprints differ by ${diff(fin[0], fin[1]).toFixed(3)}, ${diff(fin[0], fin[2]).toFixed(3)}, ${diff(fin[1], fin[2]).toFixed(3)} m)`);
    t.ok(diff(fin[0], fin[3]) < 1e-6 && Math.abs(fin[0].h - fin[3].h) < 1e-6, 'the same seed gives the same tree');
    t.ok(fin.every(f => f.h >= 1.0 && f.h <= 6.0), 'every seed ends 1.0 - 6.0 m tall');
  }
  // limits: no instant growth
  const r1 = await page.evaluate(() => __piece.act('tick', { days: 5 }));
  t.ok(r1 && r1.ok === false && r1.reason, 'act("tick", {days: 5}) refused: one tick at a time');
  const r2 = await page.evaluate(() => __piece.act('grow', { metres: 1 }));
  t.ok(r2 && r2.ok === false && r2.reason, 'act("grow") refused: growth only by ticks');
});
