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
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&traffic=1&custody=1&q=high&device=desktop&giftsave=1&stage=jobs&glide=0');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 600000 });
await p.waitForTimeout(3000);
const g = await p.evaluate(() => ({ on: !!(window.LI_TRAFFIC && LI_TRAFFIC.glue.on()), plans: window.LI_TRAFFIC ? LI_TRAFFIC.glue.stats.plans : -1 }));
ok(g.on, 'traffic.js is loaded and the glue has its world (glue.on())');
const res = await p.evaluate(async () => {
  const rt = __li.campstart.rt(), sim = rt.sim(), ex = LI_TRAFFIC.glue.world().circles, RAD = LI_TRAFFIC.glue.radius, X = LI_CUSTODY.int.X(), hut = __gift.spots().hut;
  const out = { samples: 0, inBuilding: [], close: [], minSep: 1e9, tasks: 0, own: ex.filter(c => c.own).length, t: 0, hutMin: 1e9, lentDone: false, lentErr: null };
  const last = sim.robots.map(r => ({ x: r.x, z: r.z })), trav = sim.robots.map(() => 0);
  const diag = []; const check = tag => { out.samples++;
    sim.robots.forEach((r, i) => { trav[i] += Math.hypot(r.x - last[i].x, r.z - last[i].z); last[i] = { x: r.x, z: r.z }; if (r.state === 'task') out.tasks++;
      for (const c of ex) { if (c.r === 8.5 || (c.own === 'bay' && Math.hypot(c.x - sim.YP.bays[r.bay].x, c.z - sim.YP.bays[r.bay].z) < .1)) continue; if (r.state === 'task' && (c.r >= 3 || c.own === 'store')) continue;
        if (Math.hypot(r.x - c.x, r.z - c.z) < c.r - .02 && out.inBuilding.length < 12) out.inBuilding.push(tag + ' robot ' + i + ' ' + r.state + ' in circle ' + (c.own || 'ex') + ' r' + c.r + ' at ' + c.x.toFixed(1) + ',' + c.z.toFixed(1)); }
      for (let j = i + 1; j < sim.robots.length; j++) { const o = sim.robots[j], d = Math.hypot(r.x - o.x, r.z - o.z); out.minSep = Math.min(out.minSep, d); if (d < 2 * RAD - .02 && out.close.length < 12) out.close.push(tag + ' ' + i + '/' + j + ' ' + d.toFixed(2) + ' ' + r.state + '/' + o.state); } }); };
  /* make the camp robots leave: charged, timers run out, day, dry */
  sim.robots.forEach(r => { r.charge = 1; r.timer = 0; }); sim.env.night = false; sim.env.rain = false; rt.force({ night: false, rain: false });   /* the camp's own override: day and dry, so isShelter() never calls a lent robot home */
  check('start');
  for (let k = 0; k < 120; k++) { if (k % 20 === 0) sim.robots.forEach(r => { if (r.state === 'bay') { r.charge = 1; r.timer = 0; } }); rt.advance(.5); out.t += .5; check('adv' + k); }
  out.travelled = trav.map(v => +v.toFixed(1)); out.movers = trav.filter(v => v > 5).length;
  /* a lent-out robot (custody bridge borrow): to the far side of the hut, one act leg, back to the apron */
  const i0 = sim.robots.findIndex(r => r.state === 'bay' || r.state === 'sort' || r.state === 'home' || r.state === 'out' || r.state === 'work');
  if (i0 >= 0 && hut) { const r = sim.robots[i0], dx = hut.x - r.x, dz = hut.z - r.z, d = Math.hypot(dx, dz) || 1, tx = hut.x + dx / d * 6, tz = hut.z + dz / d * 6, ap = sim.YP.apron;
    X.borrow(i0, [{ x: tx, z: tz }, { x: tx, z: tz, act: 'work', dur: 2 }, { x: ap.x, z: ap.z }], 'test'); const o = X.P.err[i0]; out.started = !!o && sim.robots[i0].state === 'task'; out.lentLegs = o ? o.e.legs.length : -1; out.lentFrom = { x: r.x, z: r.z }; out.lentMoved = 0; if (!o) { out.lentErr = 'borrow made no errand'; } else
    await new Promise(res => { let n = 0; const f = () => { check('lent' + n); const q = sim.robots[i0]; out.hutMin = Math.min(out.hutMin, Math.hypot(q.x - hut.x, q.z - hut.z)); if (diag.length < 8) diag.push({ n, st: q.state, err: !!X.P.err[i0], i: X.P.err[i0] && X.P.err[i0].e.i, mv: X.P.err[i0] && X.P.err[i0].e.moving, ch: +q.charge.toFixed(2), env: [sim.env.night, sim.env.rain].join('/'), ready: X.P.ready, perr: (X.P.errs || []).slice(-2) }); out.lentMoved = Math.max(out.lentMoved, Math.hypot(q.x - out.lentFrom.x, q.z - out.lentFrom.z)); if (!X.P.err[i0]) { out.lentDone = true; res(); return; } if (++n < 6000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    out.lentLegsAfter = o.e.legs.length; } else out.lentErr = 'no robot or no hut';
  out.diag = diag; out.stats = LI_TRAFFIC.glue.stats; return out; });
console.log('lent diag ' + JSON.stringify(res.diag).slice(0, 900));
console.log('samples ' + res.samples + ', game seconds through advance ' + res.t + ', travelled m ' + JSON.stringify(res.travelled) + ', closest two robots ' + res.minSep.toFixed(2) + ' m, lent-out robot samples ' + res.tasks + ', hut closest ' + res.hutMin.toFixed(2) + ', own footprints in S.ex ' + res.own + ', legs ' + res.lentLegs + '->' + res.lentLegsAfter + ', glue stats ' + JSON.stringify(res.stats));
ok(res.movers >= 3, 'at least 3 camp robots really travelled more than 5 m (' + res.movers + ')');
ok(res.stats.plans > 0, 'the planner was used (glue.stats.plans ' + res.stats.plans + ')');
ok(res.started && res.lentDone && res.lentMoved > 5, 'the lent-out robot started, walked more than 5 m and finished its errand with an act leg (legs ' + res.lentLegs + ' -> ' + res.lentLegsAfter + ', moved ' + (res.lentMoved || 0).toFixed(1) + (res.lentErr ? ', ' + res.lentErr : '') + ')');
ok(res.hutMin < 40 && res.hutMin >= 4.2 - .1, 'the lent-out robot went round the hut (closest ' + res.hutMin.toFixed(2) + ' m, circle r 4.2)');
ok(res.own >= 5, 'the yard footprints are in S.ex (' + res.own + ')');
ok(res.inBuilding.length === 0, 'no robot centre inside a building circle other than its own dock' + (res.inBuilding.length ? ': ' + res.inBuilding.slice(0, 4).join('; ') : ''));
ok(res.close.length === 0, 'no two robots closer than the sum of their radii' + (res.close.length ? ': ' + res.close.slice(0, 4).join('; ') : ''));
ok(errs.length === 0, 'zero console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ').slice(0, 400) : ''));
console.log((fails ? 'FAILED ' + fails : 'ALL PASSED'));
await browser.close(); process.exit(fails ? 1 : 0);
