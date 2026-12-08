import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 698, height: 890 } }); await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c.newPage(); p.setDefaultTimeout(1800000); const t0 = Date.now(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=2');
await p.waitForFunction(() => window.__store2 && (__store2.failed() || (__store2.ready() && __store2.crab().ready)), null, { timeout: 1800000 });
console.log('t', (Date.now() - t0) / 1000);
console.log(JSON.stringify(await p.evaluate(() => ({ failed: __store2.failed(), errs: __store2.errs(), site: __store2.site(), clash: __store2.ready() ? __store2.clash() : null, crab: __store2.crab(), col: __store2.collector() }))), errs.slice(0, 3));
if (process.argv.includes('run')) {
  await p.evaluate(() => __store2.tap()); let last = -1, lastSay = ''; const t1 = Date.now();
  for (let i = 0; i < 20000; i++) { const r = await p.evaluate(() => { for (let k = 0; k < 300 && !__store2.finished() && !__store2.failed(); k++) __store2.step(1 / 30, 1); return { n: __store2.stepNo(), say: __store2.say(), fin: __store2.finished(), failed: __store2.failed(), t: __store2.simT() }; });
    if (r.n !== last) { console.log('step', r.n, Math.round((Date.now() - t1) / 1000) + 's', 'sim', Math.round(r.t)); last = r.n; }
    if (r.say !== lastSay && process.argv.includes('v')) { console.log('   ', r.say.slice(0, 160)); lastSay = r.say; }
    if (r.fin || r.failed || (i > 30 && r.n === 0)) { console.log(JSON.stringify(r)); break; } }
  console.log(JSON.stringify(await p.evaluate(() => ({ rules: __store2.rules(), jump: __store2.jump(), inst: __store2.installed().length, n: __store2.nPieces(), count: __store2.countLine(), extra: __store2.extra ? __store2.extra() : null }))));
}
console.log('errs', errs.slice(0, 5));
await b.close();
