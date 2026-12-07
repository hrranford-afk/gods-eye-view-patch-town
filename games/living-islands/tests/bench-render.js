/* THE WORKBENCH TOP, real-device play-through and pictures (not a device: headless chromium on software GL, so the frame rate is low and the build is slower than on an iPad).
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/bench-render.js play      (very slow: allow 60 minutes, run it detached)
   play: a browser that looks like a real one (navigator.webdriver false, so the game saves), 698x890, touch.
     1 the plain link (?game=gift&level=1) is open for 30 s, so a saved game exists; it is read on a neutral page (a markdown file of the repo)
     2 the bench link (?game=gift&level=1&bench=1): the real button is tapped with .tap() (no test hook is called), and the page is only WATCHED, in real time, to the end
     3 the saved game is read again on the neutral page: it must be byte for byte the same
     pictures at real speed to shots/bench/b4/ (g-bench-4: the bench from bare ground): start, tools loaded at the camp bench, sawing, digging, post in the jig, packing, a rail, the level check, the top's batten, finished, the workshop */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'shots/bench/b4'); fs.mkdirSync(OUT, { recursive: true });
const NEUTRAL = 'file://' + ROOT + '/atlas/blueprints/README.md';
const mode = process.argv[2] || 'play';
if (mode !== 'play') { console.log('usage: bench-render.js play'); process.exit(2); }
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-blink-features=AutomationControlled'] });
const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
await c.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const errs = []; let fails = 0;
const ok = (b, m) => { console.log((b ? 'PASS ' : 'FAIL ') + m); if (!b) fails++; };
const page = async () => { const p = await c.newPage(); p.setDefaultTimeout(1800000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); return p; };
const readSave = async () => { const p = await page(); await p.goto(NEUTRAL); const v = await p.evaluate(() => { try { return localStorage.getItem('li.gift.day1'); } catch (e) { return 'ERR ' + e.message; } }); await p.close(); return v; };
/* 1 */
let p = await page(); await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1'); await p.waitForTimeout(30000);
const direct = await p.evaluate(() => localStorage.getItem('li.gift.day1')); await p.goto('about:blank'); await p.close();
const save1 = await readSave();
ok(typeof save1 === 'string' && save1.length > 20 && save1 === direct, '1 a saved game exists after 30 s on the plain link and the neutral page reads it (' + (save1 ? save1.length : 0) + ' bytes)');
/* 2 */
p = await page(); const shot = async n => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot ' + n + ' at ' + ((Date.now() - T0) / 1000).toFixed(0) + ' s'); };
let T0 = Date.now(); await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&bench=1');
await p.waitForFunction(() => window.__bench && (__bench.ready() || __bench.failed()), null, { timeout: 900000 }); await p.waitForFunction(() => __bench.failed() || (__bench.crab().ready && __bench.collector().ready), null, { timeout: 900000 });
ok(!(await p.evaluate(() => __bench.failed())), '2 the bench page is ready');
await p.waitForFunction(() => { const l = __bench.lookInfo(); return l.autoDone; }, null, { timeout: 900000, polling: 500 }); await p.waitForTimeout(8000);
await shot('01_start');
T0 = Date.now(); await p.locator('#bn-go').tap(); const tapT = Date.now();
await p.waitForFunction(() => __bench.tapInfo().moveAt, null, { timeout: 120000 }); const ti = await p.evaluate(() => __bench.tapInfo());
ok(ti.firstMoveMs < 15000, '2 work starts ' + Math.round(ti.firstMoveMs) + ' ms after the tap');
const got = {}; const want = [
  ['02_camp_bench_loading_tools', s => s.no === 1 && s.sec > 8],
  ['03_sawing', s => s.no === 2 && Object.values(s.w).includes('saw')],
  ['04_digging', s => s.no === 5 && s.tool === 'scoop' && s.sec > (got['03_sawing'] || 0) + 1],
  ['05_post_in_jig', s => s.no === 6 && s.held === 'existing_Lfront' && s.hand && s.hand[1] < 1.3],
  ['06_packing', s => s.no === 7 && s.tool === 'scoop'],
  ['07_rail', s => s.no === 17 && s.w.rail_front === 'on its ledges' && s.tool === 'driver'],
  ['08_level_check', s => s.no === 23 && s.tool === 'probe'],
  ['09_top_batten', s => s.no === 26 && s.held === 'batL'],
  ['10_top_finished', s => s.no === 36 && s.ws],
  ['11_workshop', s => s.fin]];
let last = 0, ticks = 0;
for (; ;) {
  const s = await p.evaluate(() => { const m = /^Step (\d+) of 35/.exec(__bench.say()); return { ws: __bench.workshop(), no: m ? +m[1] : 36, w: __bench.where(), tool: __bench.tool(), held: __bench.held(), hand: __bench.hand(), fin: __bench.finished(), ref: __bench.refusal() }; });
  s.sec = (Date.now() - tapT) / 1000;
  if (s.ref) { ok(false, '2 the model refused a step ' + JSON.stringify(s.ref)); break; }
  for (const [name, f] of want) if (!got[name] && f(s)) { if (name === '11_workshop') await p.waitForTimeout(6000); got[name] = s.sec; await shot(name); }
  if (s.no !== last) { console.log('step ' + s.no + ' at ' + s.sec.toFixed(0) + ' s'); last = s.no; }
  if (s.fin) break; if (s.sec > 3600) { ok(false, '2 not finished in 60 minutes'); break; }
  await p.waitForTimeout(600); ticks++;
}
const fin = await p.evaluate(() => ({ finst: __bench.finstalled().length, faudit: __bench.faudit(), say: __bench.say(), count: __bench.countLine(), inst: __bench.installed().length, off: __bench.offcuts().length, audit: __bench.audit(), reach: __bench.reachErr(), jump: __bench.jump(), errs: __bench.errs(), fps: __li.stats().fps, sim: __bench.simT(), rate: __bench.rate }));
ok(fin.inst === 15 && fin.off === 4 && fin.audit.ok && fin.finst === 54 && fin.faudit.ok && /built/.test(fin.say), '2 the end: "' + fin.say + '" / "' + fin.count + '", audit ' + fin.audit.ok);
console.log('INFO real time to the end ' + ((Date.now() - tapT) / 1000).toFixed(0) + ' s; sim time ' + fin.sim.toFixed(0) + ' s at speed ' + fin.rate + '; page fps ' + fin.fps + '; max jump ' + (fin.jump.max * 100).toFixed(1) + ' cm (' + fin.jump.what + '); reach errors ' + fin.reach);
ok(Object.keys(got).length === want.length, '2 pictures taken: ' + Object.keys(got).join(', ') + ' + 01_start');
await p.goto('about:blank'); await p.close();
/* 3 */
const save2 = await readSave();
ok(save2 === save1, '3 the saved game is byte for byte the same after the bench play-through (' + (save2 ? save2.length : 0) + ' bytes): ' + (save2 === save1 ? 'identical yes' : 'identical NO'));
ok(errs.length === 0, 'no page errors ' + errs.slice(0, 3).join(' | '));
await browser.close(); process.exit(fails ? 1 : 0);
