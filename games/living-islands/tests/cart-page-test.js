/* THE LOG CART (&cart=demo), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/cart-page-test.js [only=1,2,3,4]      (slow: allow 30 minutes; one page test at a time)
   1 flag OFF is unchanged: no cart script or global, zero console errors, the default look page keeps hash 8d962c0c and 88,790 triangles; &cart=demo on a look page (no gift) loads nothing
   2 flag ON: the whole sequence runs to the end with no refusal, no error, a clean audit at every check, and at no check was an end of the timber held by nothing; the arm never missed its reach;
     the timber ends on the bearers at the heap, the counts balance, the cart was towed, the ledger holds every kind of step; the triangle budget (about 6,000) is kept
   3 the light cart (&q=low) keeps to about 800 triangles for the cart itself and runs the opening steps without error; on the low tier the game holds the unstarted roller in its bay, so the demo seats the body itself: the whole sequence must still end clean, at a portrait tablet size
   4 the beginner faults: &cartfault=strap: the ledger refuses to move off with a strap forgotten (named), the robot goes back and the job still ends clean;
     &cartfault=lopsided: a skew timber is refused (named), re-seated, and the job still ends clean */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function load(qs, size) {
  const c = await browser.newContext({ viewport: size || { width: 1180, height: 820 } });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  return { p, c, errs, reqs };
}
const state = p => p.evaluate(() => ({ ready: __cart.ready(), t: __cart.t(), step: __cart.step(), steps: __cart.steps(), errs: __cart.errs(), halted: __cart.halted(), done: __cart.done(), unheld: __cart.unheld(), reach: __cart.reachMiss(), audit: __cart.auditLog(), refusals: __cart.refusals(), place: __cart.place(), holds: __cart.holds(), counts: __cart.counts(), log: __cart.log(), tris: __cart.tris(), cart: __cart.cartPose(), site: __cart.site(), cap: __cart.caption() }));
async function runToEnd(p, maxSecs) { const t0 = Date.now(); let s; for (;;) { s = await state(p); if (s.done || s.halted || s.errs.length > 3 || (Date.now() - t0) / 1000 > maxSecs) return s; await new Promise(r => setTimeout(r, 3000)); } }

if (want(1)) {
  const { p, c, errs, reqs } = await load('?ui=0&q=high&seed=1122');
  const r = await p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris, cart: typeof window.__cart, lib: typeof window.LI_CART, model: typeof window.LI_CART_MODEL }));
  ok(r.hash === '8d962c0c', '1 flag off: the default look hash is 8d962c0c (got ' + r.hash + ')');
  ok(r.tris === 88790, '1 flag off: 88,790 triangles (got ' + r.tris + ')');
  ok(r.cart === 'undefined' && r.lib === 'undefined' && r.model === 'undefined', '1 flag off: no cart global');
  ok(!reqs.some(u => /cart(_model)?\.js/.test(u)), '1 flag off: no cart file is fetched');
  ok(errs.length === 0, '1 flag off: zero console errors ' + errs.slice(0, 2).join(' | '));
  await c.close();
  const b = await load('?ui=0&q=high&seed=1122&cart=demo');
  const r2 = await b.p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris, cart: typeof window.__cart }));
  ok(r2.cart === 'undefined' && !b.reqs.some(u => /cart(_model)?\.js/.test(u)), '1 &cart=demo on a look page (no gift) loads nothing');
  ok(r2.hash === '8d962c0c' && r2.tris === 88790, '1 and the look is unchanged there (' + r2.hash + ', ' + r2.tris + ')');
  await b.c.close();
}
function endChecks(tag, s) {
  ok(s.done && !s.halted, tag + ' the sequence runs to its end (step ' + s.step + ' of ' + s.steps + ', "' + s.cap + '")');
  ok(s.errs.length === 0, tag + ' no page error ' + JSON.stringify(s.errs.slice(0, 2)));
  ok(s.audit.length === 0, tag + ' the audit was clean at every check ' + JSON.stringify(s.audit.slice(0, 1)));
  ok(s.unheld === 0, tag + ' at no check was an end of the timber held by nothing (' + s.unheld + ')');
  ok(s.reach === 0, tag + ' the arm never missed its reach (' + s.reach + ')');
  ok(/^heap:/.test(String(s.place)), tag + ' the timber ends on the bearers at the heap (' + s.place + ')');
  ok(s.counts && s.counts.total === 1 && s.counts.heap === 1, tag + ' the counts balance ' + JSON.stringify(s.counts));
  ok(!s.cart.hitched, tag + ' the cart is left unhitched on its jack');
}
if (want(2)) {
  const { p, c, errs } = await load('?game=gift&level=1&cart=demo&cartrate=6&cartcam=free');
  await p.waitForFunction(() => window.__cart && __cart.ready(), null, { timeout: 900000 });
  const s0 = await state(p), s = await runToEnd(p, 1500);
  endChecks('2', s);
  ok(s.refusals.length === 0, '2 a clean run has no refusal ' + JSON.stringify(s.refusals.slice(0, 2)));
  ok(Math.hypot(s.cart.x - s0.cart.x, s.cart.z - s0.cart.z) > 3, '2 the cart was towed (' + Math.hypot(s.cart.x - s0.cart.x, s.cart.z - s0.cart.z).toFixed(2) + ' m)');
  ok([/closes its grapple/, /test lifts/, /lifts end/, /sets end/, /opens its grapple/, /stake/, /strap/, /latched/, /chain/, /pin/, /jack/].every(k => s.log.some(t => k.test(t))) && s.log.length >= 40, '2 the ledger holds every kind of step (' + s.log.length + ' entries)');
  ok(s.tris && !s.tris.low && s.tris.all <= 6200, '2 the triangle budget is kept on high (' + JSON.stringify(s.tris) + ')');
  ok(errs.length === 0, '2 zero console errors ' + errs.slice(0, 2).join(' | '));
  await c.close();
}
if (want(3)) {
  const { p, c, errs } = await load('?game=gift&level=1&cart=demo&q=low&cartrate=6', { width: 700, height: 1000 });
  await p.waitForFunction(() => window.__cart && __cart.ready(), null, { timeout: 900000 });
  const s = await runToEnd(p, 1500);
  ok(s.tris && s.tris.low && s.tris.cart <= 850, '3 the light cart is about 800 triangles (' + JSON.stringify(s.tris) + ')');
  endChecks('3 low tier, portrait:', s);
  ok(s.refusals.length === 0, '3 low tier: no refusal ' + JSON.stringify(s.refusals.slice(0, 2)));
  const hud = await p.evaluate(() => [...document.querySelectorAll('#gd-strip,#gd-phys,#gd-left,#gd-hint,#gd-compass,#gd-ledgerline,#gd-ledger-btn,#gd-notes-btn,#bd-main')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id));
  ok(hud.length === 0, '3 the level HUD is hidden in the demo ' + JSON.stringify(hud));
  ok(await p.evaluate(() => ['gd-menu-btn', 'gs-chip'].every(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; })), '3 Menu and Sound stay');
  ok(errs.length === 0, '3 zero console errors ' + errs.slice(0, 2).join(' | '));
  await c.close();
}
if (want(4)) {
  for (const [f, code] of [['strap', 'strap_off'], ['lopsided', 'lopsided']]) {
    const { p, c } = await load('?game=gift&level=1&cart=demo&cartrate=6&cartcam=free&cartfault=' + f);
    await p.waitForFunction(() => window.__cart && __cart.ready(), null, { timeout: 900000 });
    const s = await runToEnd(p, 1700);
    ok(s.refusals.some(r => r.code === code), '4 ' + f + ': the ledger refuses and names it (' + JSON.stringify(s.refusals.map(r => r.code)) + ')');
    endChecks('4 ' + f + ':', s);
    await c.close();
  }
}
await browser.close();
console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ' checks)');
process.exit(fails ? 1 : 0);
