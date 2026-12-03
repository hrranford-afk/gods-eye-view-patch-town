/* dress.js, page check: headless chromium on software GL (swiftshader). Slow: allow minutes.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/dress-page-test.js
   1 the default look page: dress.js is not fetched, nothing of it exists, the static hash and the triangle count are the old ones (8d962c0c, 88,790)
   2 the Gift without the flag, and with &dress=0 on level one: not fetched
   3 level one on Low (&game=gift&level=1&crew=1&moods=1&water=1&traffic=1): fetched, built, zero console errors; the cost measured by drawing the scene with and without it is inside the Low budget
     (8,000 triangles, 12 draw calls); the lamps light one after another when the sun goes down and go out when it comes up; the gull changes post when it is shooed; the water robot is weathered
   4 High (&dress=1): inside the High budget (25,000 triangles); the same plan on five loads (four with crew, moods, water and traffic, one plain): the plan waits for the Gift's stock bays and post,
     and reads nothing that moves */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const NOISE = /GL Driver|GPU stall|ReadPixels|Automatic fallback to software WebGL/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await ctx.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
async function open(q) {
  const p = await ctx.newPage(), errs = [], reqs = []; p.setDefaultTimeout(900000);
  p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('request', r => { if (/dress\.js/.test(r.url())) reqs.push(r.url()); });
  await p.goto('file://' + ROOT + '/islands_look.html' + q);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  return { p, errs, reqs };
}
const none = async (q, name) => { const { p, reqs } = await open(q); const r = await p.evaluate(() => ({ core: !!(window.LI_DRESS), api: !!window.__dress, tag: !!document.querySelector('script[src*="dress.js"]'), grp: false })); ok(reqs.length === 0 && !r.core && !r.api && !r.tag, name + ': dress.js is not fetched and nothing of it exists'); return p; };

/* 1 */
{ const p = await none('?ui=0&q=high&seed=1122', 'default look page'); const r = await p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r.hash === '8d962c0c' && r.tris === 88790, 'default look page: unchanged (hash ' + r.hash + ', ' + r.tris + ' triangles)'); await p.close(); }
/* 2 */
{ const p = await none('?game=gift&q=low&giftsave=0', 'the Gift without the flag'); await p.close(); const p2 = await none('?game=gift&level=1&dress=0&q=low&giftsave=0', 'level one with &dress=0'); await p2.close(); }
/* 3 */
{ const { p, errs, reqs } = await open('?game=gift&level=1&crew=1&moods=1&water=1&traffic=1&q=low&giftsave=0');
  await p.waitForFunction(() => window.__dress && (__dress.ready() || __dress.err()), null, { timeout: 300000 });
  const S = (f, a) => p.evaluate(f, a);
  ok(reqs.length === 1 && await S(() => __dress.ready() && !__dress.err()), 'level one, Low: dress.js fetched once and built (tier ' + await S(() => __dress.tier()) + ')');
  const c = await S(() => { const b = __dress.bench() || __dress.posts()[0]; __li.setView({ tx: b.x, tz: b.z, dist: 60, phi: .9, theta: 0, fov: 45, ty: 0 }); try { __gift.focus(b.x, b.z, 60, 0, .9); } catch (e) { /* the view is set */ } return __dress.counts(); });
  await p.waitForTimeout(3000);
  const m = await S(() => __dress.measure()), built = await S(() => ({ tris: __dress.tris(), est: __dress.estimate(), meshes: __dress.meshes() }));
  ok(m && m.tris > 1500 && m.tris <= 8000 && built.tris <= 8000, 'Low: +' + (m && m.tris) + ' triangles drawn (built ' + built.tris + ', worst case ' + built.est + '), budget 8,000');
  ok(m && m.calls > 0 && m.calls <= 12, 'Low: +' + (m && m.calls) + ' draw calls (' + built.meshes + ' meshes), budget 12');
  ok(c.posts >= 3 && c.thrift > 10 && c.bench === 1, 'Low: the camp is dressed (' + JSON.stringify(c) + ')');
  /* the lamps, driven by the sun's height */
  const lit = async e => S(v => { __dress.forceElev(v); __dress.settle(); return __dress.lit(); }, e), nL = await S(() => __dress.lamps().length);
  const day = await lit(30), mid = await lit(3), night = await lit(-8), dawn = await lit(3), day2 = await lit(30);
  ok(day === 0 && night === nL && mid > 0 && mid < nL && dawn === mid && day2 === 0, 'lamps: 0 lit by day, ' + mid + ' of ' + nL + ' part way through dusk, all ' + night + ' at night, ' + dawn + ' part way through dawn, 0 again by day');
  await S(() => __dress.forceElev(null));
  /* the gull */
  const g0 = await S(() => __dress.gull()); await S(() => { __dress.shoo(); for (let i = 0; i < 120; i++) __dress.frame(.1); }); const g1 = await S(() => __dress.gull());
  ok(g0 && g1 && g1.hops === g0.hops + 1 && g1.at !== g0.at && g1.to === -1, 'the gull: shooed, it flies to another lantern post and settles (post ' + (g0 && g0.at) + ' to post ' + (g1 && g1.at) + ')');
  await p.waitForFunction(() => __dress.barge(), null, { timeout: 60000 }).catch(() => { });
  ok(await S(() => !!window.__water && __dress.barge()), 'the water robot is there and weathered');
  /* nothing of the dressing is stock: the counts the game keeps are untouched by showing or hiding it */
  const st0 = await S(() => JSON.stringify(__gift.state().stock)); await S(() => { __dress.show(false); }); await p.waitForTimeout(500); await S(() => { __dress.show(true); }); const st1 = await S(() => JSON.stringify(__gift.state().stock));
  ok(st0 === st1 && await S(() => __gift.targets().every(t => !/dress/.test(String(t.id)))), 'scenery only: the stock is the same with the dressing hidden or shown, and none of it is a tap target');
  await p.waitForTimeout(2000);
  ok(errs.length === 0, 'level one with crew, moods, water and traffic: zero console errors' + (errs.length ? ' (' + errs.slice(0, 2).join(' | ').slice(0, 300) + ')' : ''));
  await p.close(); }
/* 4 */
{ const hashes = [];
  for (let k = 0; k < 5; k++) { const { p, errs } = await open(k === 4 ? '?game=gift&dress=1&q=high&giftsave=0&ui=0' : '?game=gift&dress=1&crew=1&moods=1&water=1&traffic=1&q=high&giftsave=0&ui=0');
    await p.waitForFunction(() => window.__dress && (__dress.ready() || __dress.err()), null, { timeout: 300000 }); hashes.push(await p.evaluate(() => __dress.hash() + (__dress.settled() ? '' : ' (not settled)')));
    if (k === 0) { await p.evaluate(() => { const b = __dress.bench() || __dress.posts()[0]; __li.setView({ tx: b.x, tz: b.z, dist: 60, phi: .9, theta: 0, fov: 45, ty: 0 }); try { __gift.focus(b.x, b.z, 60, 0, .9); } catch (e) { /* set */ } }); await p.waitForTimeout(3000);
      const m = await p.evaluate(() => __dress.measure()), b = await p.evaluate(() => ({ tris: __dress.tris(), est: __dress.estimate(), light: __dress.light() }));
      ok(m && m.tris > 8000 && m.tris <= 25000 && b.tris <= 25000 && b.est <= 25000, 'High: +' + (m && m.tris) + ' triangles drawn (built ' + b.tris + ', worst case ' + b.est + '), budget 25,000; +' + (m && m.calls) + ' draw calls; one real light: ' + b.light);
      ok(errs.length === 0, 'High: zero console errors' + (errs.length ? ' (' + errs[0].slice(0, 200) + ')' : '')); }
    await p.close(); }
  ok(hashes[0] && hashes.every(h => h === hashes[0]) && !/not settled/.test(hashes[0]), 'High: the same plan on five loads, four with crew, moods, water and traffic and one plain (' + hashes.join(', ') + ')'); }

console.log(`\n${n - fails} of ${n} passed`);
await browser.close();
process.exit(fails ? 1 : 0);
