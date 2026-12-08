/* developer check for store3_build.js (not a test): opens ?game=gift&level=1&store=3 and prints page errors and readiness. Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/store3-quick.js */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 698, height: 890 } }); await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c.newPage(); p.on('pageerror', e => console.log('PE', e.message, e.stack && e.stack.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') console.log('CE', m.text().slice(0, 300)); });
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=3');
for (let i = 0; i < 30; i++) { await p.waitForTimeout(5000); const r = await p.evaluate(() => window.__store3 ? { f: __store3.failed(), r: __store3.ready(), e: __store3.errs(), c: __store3.crab().ready } : 'none'); console.log(JSON.stringify(r)); if (r !== 'none' && (r.f || (r.r && r.c))) break; }
await b.close();
