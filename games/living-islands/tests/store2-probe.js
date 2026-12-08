/* developer probe for store2_build.js (not a test): opens ?game=gift&level=1&store=2, taps, runs the build fast and prints where it stops. Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/store2-probe.js [shot=name] [upto=n] */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const UPTO = Number(arg('upto') || 99), SHOTS = (arg('shots') || '').split(',').filter(Boolean);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels|m4a|NotSupported|no supported/.test(m.text())) errs.push(m.text()); });
const t0 = Date.now(); const log = s => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's ' + s);
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=2');
await p.waitForFunction(() => window.__store2 && (__store2.failed() || (__store2.ready() && __store2.crab().ready)), null, { timeout: 900000 });
log(JSON.stringify(await p.evaluate(() => ({ f: __store2.failed(), e: __store2.errs(), site: __store2.site(), crab: __store2.crab(), say: __store2.say(), count: __store2.countLine(), clash: (() => { const c = __store2.clash(); return { n: c.n, min: c.minGap, bad: c.bad.slice(0, 5), bench: c.benchGap }; })() }))));
const shoot = async n => { await p.waitForTimeout(2500); fs.mkdirSync(path.join(ROOT, 'shots/store/s2'), { recursive: true }); await p.screenshot({ path: path.join(ROOT, 'shots/store/s2', n + '.png') }); log('shot ' + n); };
if (SHOTS.includes('start')) await shoot('start');
await p.evaluate(() => __store2.tap());
let last = -1;
for (let i = 0; i < 4000; i++) {
  const r = await p.evaluate(K => { for (let k = 0; k < K && !__store2.finished() && !__store2.failed(); k++) __store2.step(1 / 30, 1); return { n: __store2.stepNo(), f: __store2.failed(), fin: __store2.finished(), say: __store2.say(), r: __store2.rules(), fr: __store2.frames(), e: __store2.errs() }; }, globalThis.__dk || !SHOTS.includes('docked') ? 300 : 20);
  if (r.n !== last) { log('step ' + r.n + ' ' + r.say + ' rules ' + JSON.stringify({ b: r.r.brakeBad, s: r.r.slingBad, t: r.r.thru, tw: r.r.thruWhat })); last = r.n; for (const s of SHOTS) if (s === 'step' + r.n) await shoot(s); }
  if (r.f || r.fin || r.n > UPTO) { log("aims " + JSON.stringify(await p.evaluate(() => __store2.extra().dockAims))); log('END ' + JSON.stringify(r)); break; }
  if (SHOTS.includes('docked') && !globalThis.__dk && await p.evaluate(() => __store2.winch().R.docked)) { globalThis.__dk = 1; await p.evaluate(() => __store2.aim('winchR', true)); await shoot('docked'); }
  if (i % 20 === 0) log('.. ' + r.say + ' ' + JSON.stringify(r.fr));
}
log('errs ' + errs.join(' | '));
if (SHOTS.includes('end')) { await p.evaluate(() => __store2.aim('done', true)); await shoot('end'); }
await browser.close();
