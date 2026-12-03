/* TRAFFIC (&traffic=1), page test: headless chromium on software GL (swiftshader). Slow: allow minutes.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/traffic-page-test.js
   Reads the page's own state only: __li.campstart.rt().sim().robots (x, z, state, bay) and LI_TRAFFIC.glue.world().circles (the page's S.ex exclusion circles minus the big yard circle; with &traffic=1 they also hold the yard's bays, piles, bench, stores and post).
   1 the flag loads traffic.js and the glue is on; zero console errors
   2 about 60 game seconds (0.5 s steps through the camp routine's own advance(), then real frames for the lent-out robots): at every sample no robot centre is inside a building circle other than its own dock
     (exempt: the one big yard circle, a robot's own bay, and for a lent-out robot the big site circles r >= 3 and the stock stores it fetches from), and no two robots are closer than the sum of their radii (0.84 m) */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await ctx.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(900000);
p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&traffic=1&q=high&device=desktop&giftsave=1&stage=jobs&glide=0');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 600000 });
await p.waitForTimeout(3000);
const g = await p.evaluate(() => ({ on: !!(window.LI_TRAFFIC && LI_TRAFFIC.glue.on()), plans: window.LI_TRAFFIC ? LI_TRAFFIC.glue.stats.plans : -1 }));
ok(g.on, 'traffic.js is loaded and the glue has its world (glue.on())');
const res = await p.evaluate(async () => {
  const rt = __li.campstart.rt(), sim = rt.sim(), ex = LI_TRAFFIC.glue.world().circles, RAD = LI_TRAFFIC.glue.radius, out = { samples: 0, inBuilding: [], close: [], minSep: 1e9, tasks: 0, maxCirclesOwn: ex.filter(c => c.own).length, t: 0 };
  const check = tag => { out.samples++;
    sim.robots.forEach((r, i) => { if (r.state === 'task') out.tasks++;
      for (const c of ex) { if (c.r === 8.5 || (c.own === 'bay' && Math.hypot(c.x - sim.YP.bays[r.bay].x, c.z - sim.YP.bays[r.bay].z) < .1)) continue; if (r.state === 'task' && (c.r >= 3 || c.own === 'store')) continue;
        if (Math.hypot(r.x - c.x, r.z - c.z) < c.r - .02 && out.inBuilding.length < 12) out.inBuilding.push(tag + ' robot ' + i + ' ' + r.state + ' in circle ' + (c.own || 'ex') + ' r' + c.r + ' at ' + c.x.toFixed(1) + ',' + c.z.toFixed(1)); }
      for (let j = i + 1; j < sim.robots.length; j++) { const o = sim.robots[j], d = Math.hypot(r.x - o.x, r.z - o.z); out.minSep = Math.min(out.minSep, d); if (d < 2 * RAD - .02 && out.close.length < 12) out.close.push(tag + ' ' + i + '/' + j + ' ' + d.toFixed(2) + ' ' + r.state + '/' + o.state); } }); };
  check('start');
  for (let k = 0; k < 120; k++) { rt.advance(.5); out.t += .5; check('adv' + k); }
  /* then real frames: the lent-out robots move in the page's own tick */
  await new Promise(res => { let n = 0; const f = () => { check('frame' + n); if (++n < 240) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  out.stats = LI_TRAFFIC.glue.stats; out.perr = (__gift.err && __gift.err()) || null; return out; });
console.log('samples ' + res.samples + ', game seconds through advance ' + res.t + ', closest two robots ' + res.minSep.toFixed(2) + ' m, lent-out robot samples ' + res.tasks + ', own footprints in S.ex ' + res.maxCirclesOwn + ', glue stats ' + JSON.stringify(res.stats));
ok(res.maxCirclesOwn >= 5, 'the yard footprints are in S.ex (' + res.maxCirclesOwn + ')');
ok(res.inBuilding.length === 0, 'no robot centre inside a building circle other than its own dock' + (res.inBuilding.length ? ': ' + res.inBuilding.slice(0, 4).join('; ') : ''));
ok(res.close.length === 0, 'no two robots closer than the sum of their radii' + (res.close.length ? ': ' + res.close.slice(0, 4).join('; ') : ''));
ok(errs.length === 0, 'zero console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ').slice(0, 400) : ''));
console.log((fails ? 'FAILED ' + fails : 'ALL PASSED'));
await browser.close(); process.exit(fails ? 1 : 0);
