/* custody + polish + graphics: the plank chain still completes with &custody=1&polish=1&gfx=1 (robots drawn x1.25).
   Regression for: polish_robots scaled the robot node, custody predicted the pad height from the unscaled size, the arm stalled at align ("the strap is -14 cm off the pad in height").
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/custody-polish-page-test.js
   Headless chromium, software GL: not a device. The grip is still measured from the real finger meshes (anchor distance, gap), nothing is faked. */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const { browser } = await launch();
async function chain(extra, label) {
  const qs = '?game=gift&q=low&device=ipad&giftsave=1&custody=1&dev=1' + extra + '&glide=0';
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 } }), p = await c2.newPage(); p.setDefaultTimeout(240000); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const local = process.env.THREE_JS || '/tmp/three.js'; if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); await p.waitForTimeout(2500);
  const S = (f, a) => p.evaluate(f, a);
  await S(() => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); __boat.teleport(f.x, f.z, 0, 'drive'); __gift.phys().advance(.6); });
  await S(() => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); __boat.unload(); __gift.closeCard(); __gift.phys().advance(2); });
  await S(() => { __custody.startCarryUp(true); __gift.phys().advance(60); });
  await S(() => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; __gift.setRobots([true, false, false]); });
  const scale = await S(() => __li.campstart.rt().node(0).scale.x);
  const r = await S(() => { let t = 0, worstAnchor = 0; while (t < 900) { const j = __custody.job(); if (j && j.m && j.m.anchorDistance !== undefined && j.phase === 'engage') worstAnchor = Math.max(worstAnchor, j.m.anchorDistance); if (j && j.stuck) break; if (!j && t > 5 && __custody.state().place === 'site:cistern:lining1') break; __gift.phys().advance(.25); t += .25; }
    const j = __custody.job(); return { t, stuck: j && j.stuck, place: __custody.state().place, probs: __custody.state().probs.length, errs: __custody.state().errs.concat(__gift.err()) }; });
  ok(!r.stuck && r.place === 'site:cistern:lining1', label + ': the plank reached the lining bracket (robot node scale ' + scale + '), stuck: ' + (r.stuck || 'no'));
  const ins = await S(() => { __gift.phys().startAct('site', true); __gift.phys().advance(3); return { place: __custody.state().place, stage: __custody.ledger().builds()[0].stage, b: __gift.phys().state().ph.b.stage }; });
  ok(ins.place === 'installed:cistern:lining1' && ins.stage === 1 && ins.b === 4, label + ': the held press installs it (' + ins.place + ', ledger stage ' + ins.stage + ')');
  ok(r.probs === 0 && r.errs.length === 0 && errs.length === 0, label + ': audit agrees, no custody, gift or page error' + (r.errs[0] || errs[0] || ''));
  await c2.close(); return scale;
}
const s0 = await chain('', 'custody only');
const s1 = await chain('&polish=1&gfx=1', 'custody + polish + gfx');
ok(Math.abs(s1 / s0 - 1.25) < 1e-6, 'the polish robots are still drawn 1.25 times bigger with the chain working (' + s0 + ' -> ' + s1 + ')');
await browser.close();
console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
