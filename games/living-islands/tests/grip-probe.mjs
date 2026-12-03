/* THE GRIP: a development probe (not the locked test: that is tests/grip-page-test.js). Opens the page with &crew=1&grip=1, steps the crew and prints each robot's grip phase when it changes.
   Run: NODE_PATH=$(npm root -g) node tests/grip-probe.mjs "<extra query>" <steps> <dt>      SHOT=<every n steps> OUT=<dir> for stills */
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '/tmp';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 } }); await c2.route('**/three.min.js', r => r.fulfill({ path: process.env.THREE_JS || '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(600000); const errs = [];
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0&crew=1&grip=1&gripcam=1' + (process.argv[2] || ''));
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots()); await p.waitForFunction(() => __li.campstart.rt().ready());
console.log('grip', await p.evaluate(() => typeof window.__grip + ' ' + (window.__grip && __grip.on)));
await p.evaluate(() => { __crew.start(); if (!window.__live) __crew.tick = () => __grip.rebind(); });
console.log('skipped', await p.evaluate(() => { let n = 0; while (n < 600 && Object.values(__grip.state()).every(b => b.st === 'idle')) { __crew.advance(.25); n++; } return n * .25; }), 's of walking');
const steps = +(process.argv[3] || 60), dt = +(process.argv[4] || .1);
let last = '';
for (let i = 0; i < steps; i++) {
  const r = await p.evaluate(d => { for (let k = 0; k < 10; k++) __crew.advance(d); const st = __grip.state(), o = {}; for (const k in st) o[k] = st[k].kind + ':' + st[k].st + '/' + st[k].phase + (st[k].refusal ? ' !' + st[k].refusal.slice(0, 60) : '') + ' ik' + (st[k].ikErr || 0).toFixed(3) + '/' + st[k].ikMax.toFixed(3) + ' ' + (st[k].pid || ''); return { o, e: __grip.errs(), ce: __crew.errs(), j: [__grip.jumps(), __grip.loose(), __grip.fallbacks()], line: __crew.line(), cons: __grip.consistent() }; }, dt);
  const s = JSON.stringify(r); if (s !== last) console.log(i, s); last = s;
  if (process.env.SHOT && i % +process.env.SHOT === 0) await p.screenshot({ path: OUT + '/p' + String(i).padStart(3, '0') + '.png' });
}
console.log('jumps', await p.evaluate(() => __grip.jumpLog()));
console.log('errs', errs.slice(0, 8)); await browser.close();
