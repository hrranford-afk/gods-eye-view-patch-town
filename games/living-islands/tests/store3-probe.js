/* developer probe for store3_build.js (not a test): opens ?game=gift&level=1&store=3, taps, runs the build fast and prints where it stops. Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/store2-probe.js [shot=name] [upto=n] */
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
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=3');
await p.waitForFunction(() => window.__store3 && (__store3.failed() || (__store3.ready() && __store3.crab().ready)), null, { timeout: 900000 });
log(JSON.stringify(await p.evaluate(() => ({ f: __store3.failed(), e: __store3.errs(), site: __store3.site(), crab: __store3.crab(), say: __store3.say(), count: __store3.countLine(), clash: (() => { const c = __store3.clash(); return { n: c.n, min: c.minGap, bad: c.bad.slice(0, 5), bench: c.benchGap }; })() }))));
const shoot = async n => { await p.waitForTimeout(2500); fs.mkdirSync(path.join(ROOT, 'shots/store/s3'), { recursive: true }); await p.screenshot({ path: path.join(ROOT, 'shots/store/s3', n + '.png') }); log('shot ' + n); };
if (SHOTS.includes('start')) await shoot('start');
await p.evaluate(() => __store3.tap());
let last = -1;
for (let i = 0; i < 4000; i++) {
  const r = await p.evaluate(K => { for (let k = 0; k < K && !__store3.finished() && !__store3.failed(); k++) __store3.step(1 / 30, 1); return { n: __store3.stepNo(), f: __store3.failed(), fin: __store3.finished(), say: __store3.say(), r: __store3.rules(), fr: __store3.frames(), e: __store3.errs(), c: __store3.crane(), jp: __store3.jump(), x: (({ thruFirst, reachWhat, reachMax, ropeHits, ropeChecks, ropeWorst, ropeWhat, ropeWraps, holdBad, holdBadBy, holdWhat, holdChecks, holdMoves, railBad, railWhat, railChecks, panelSnap, panelOff, trolleyMoves, strapsOn, tipBad, tipWhat, panThru, panThruWhat }) => ({ thruFirst, reachWhat, reachMax, ropeHits, ropeChecks, ropeWorst, ropeWhat, holdBad, holdBadBy, holdWhat, holdChecks, holdMoves, railBad, railWhat, railChecks, panelSnap, panelOff, trolleyMoves, strapsOn, tipBad, tipWhat, panThru, panThruWhat, ropeWraps: Object.keys(ropeWraps || {}).length }))(__store3.extra()) }; }, globalThis.__dk || !SHOTS.includes('docked') ? 300 : 20);
  if (arg('seqshots')) { const hx = await p.evaluate(() => { const e = __store3.extra(); return { s: e.holdSeen, st: e.strapsOn }; }), hs = hx.s || {};
    for (const [nm, ok, v] of [['1', (hs.push || 0) > 40, 'camp'], ['2', (hs.trestle || 0) > 30, 'roof'], ['3', (hs.hook || 0) > 200, 'roof'], ['4', (hs.trolley || 0) > 60, 'roof'], ['5', (hs.side || 0) > 60, 'roof'], ['6', (hs.side || 0) > 1200, 'roof']]) if (ok && !globalThis['__sq' + nm]) { globalThis['__sq' + nm] = 1; await p.evaluate(v => __store3.aim(v, true), v); await p.evaluate(() => { for (let k = 0; k < 6; k++) __store3.step(1 / 30, 1); }); await shoot('panel_seq_' + nm); } }
  for (const [kw, nm] of [['Lifting on', 'beam'], ['draws the panel', 'panel']]) if (arg('ropeshots') && !globalThis['__rs' + nm] && r.say.includes(kw)) { globalThis['__rs' + nm] = 1; await shoot('ropes_' + arg('ropeshots') + '_' + nm); }
  if (r.n !== last) { log('step ' + r.n + ' ' + r.say + ' rules ' + JSON.stringify({ b: r.r.brakeBad, s: r.r.slingBad, t: r.r.thru, tw: r.r.thruWhat, c: r.c })); last = r.n; for (const s of SHOTS) if (s === 'step' + r.n) await shoot(s); }
  if (r.f || r.fin || r.n > UPTO) { log("aims " + JSON.stringify(await p.evaluate(() => __store3.extra().dockAims))); log('END ' + JSON.stringify(r)); break; }
  if (SHOTS.includes('docked') && !globalThis.__dk && await p.evaluate(() => __store3.winch().R.docked)) { globalThis.__dk = 1; await p.evaluate(() => __store3.aim('winchR', true)); await shoot('docked'); }
  if (i % 20 === 0) log('.. ' + r.say + ' ' + JSON.stringify(r.fr));
}
log('errs ' + errs.join(' | '));
if (SHOTS.includes('end')) { await p.evaluate(() => __store3.aim('done', true)); await shoot('end'); }
await browser.close();
