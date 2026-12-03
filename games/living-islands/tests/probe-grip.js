/* probe: which flag breaks the grip. Run: NODE_PATH=$(npm root -g) node tests/probe-grip.js "<extra query>" ... */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
const { browser } = await launch();
for (const extra of process.argv.slice(2)) {
  const qs = '?game=gift&q=low&device=desktop&giftsave=1&custody=1&dev=1' + extra + '&glide=0';
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 } }), p = await c2.newPage(); p.setDefaultTimeout(240000);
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
  const r = await S(() => { let t = 0, last = null; while (t < 700) { const j = __custody.job(); if (j) { last = { phase: j.phase, stuck: j.stuck }; if (j.stuck || ['engage', 'carry', 'dest', 'open', 'return'].includes(j.phase)) break; } __gift.phys().advance(.25); t += .25; } const j = __custody.job(), rg = __custody.rig(0), g = __custody.plankGeom(); const nd = __li.campstart.rt().node(0);
    return { t, last, m: j && j.m, stuck: j && j.stuck, pad: rg && rg.pad, tab: g.tab, scale: nd && nd.scale.toArray(), nodeY: nd && nd.position.y, place: __custody.state().place }; });
  console.log(JSON.stringify({ extra, ...r }));
  await c2.close();
}
await browser.close();
