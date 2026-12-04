/* A mid-run reload must not idle the crew (&game=gift&level=1&crew=1&traffic=1): the pieces cleared from the shore in the 300 s after a save at t=303 and a reload
   must be within 30 percent of an unbroken run over the same 300 s. The cause it guards: the camp lent a crew robot that was still charging to rejoin to a ferry/beam errand.
   Run: NODE_PATH=/opt/node22/lib/node_modules node tests/crew-reload-page-test.js */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = 'file://' + ROOT + '/islands_look.html?game=gift&level=1&crew=1&traffic=1&q=high&device=desktop&giftsave=1&glide=0&weather=fair';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  if (fs.existsSync('/tmp/three.js')) await ctx.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(1800000);
  const load = async () => { await p.goto(URL); await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2); await p.waitForFunction(() => window.__gift && window.__gift.spots()); await p.waitForFunction(() => __li.campstart.rt().ready()); await p.waitForTimeout(4000); await p.evaluate(() => { __gift.setHour(10); __crew.start(); }); };
  const step = sec => p.evaluate(s => { for (let i = 0; i < s * 10; i++) { __crew.advance(.1); LI_PHYS.page.tick(.1); } }, sec);
  const shore = () => p.evaluate(() => LI_CREW_MODEL.counts(__crew.model()).shore);
  let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  await load(); await step(303); const a0 = await shore(); await step(300); const a1 = await shore();
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) { } });
  await load(); await step(303); await p.evaluate(() => __gift.save()); const b0 = await shore();
  await load(); const restored = await p.evaluate(() => __crew.restored()); await step(300); const b1 = await shore();
  const un = a0 - a1, rl = b0 - b1; console.log('unbroken cleared', un, 'reloaded cleared', rl, 'restored', restored);
  ok(restored, 'the save came back'); ok(un > 0, 'the unbroken run cleared pieces'); ok(rl >= .7 * un, 'after the reload the crew clears within 30 percent of an unbroken run (' + rl + ' of ' + un + ')');
  await browser.close(); console.log(bad ? 'FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
