/* THE DAY CLOCK ON THE PLAIN LINK, page test: headless chromium on software GL. Slow: allow 15 minutes.
   Run: NODE_PATH=/opt/node22/lib/node_modules node tests/clock-boat-page-test.js
   On ?game=gift&level=1 with nothing tapped (the player is stuck at the first goal) the HUD time passes 14:00 and reaches the next morning:
   the story never freezes the sky clock. The hook setHour only places the clock near the hour; the passing is the page's own. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await ctx.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(900000);
p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&q=low');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
const hud = () => p.evaluate(() => { const e = document.getElementById('gd-time'); return e ? e.textContent : ''; });
const gh = () => p.evaluate(() => __gift.state().gh);
const toMin = t => { const m = /^(\d\d):(\d\d)$/.exec(t); return m ? +m[1] * 60 + +m[2] : -1; };
ok((await hud()) !== '' && (await p.evaluate(() => __gift.stage())) === 'dock', 'the plain link starts at the first goal with a time on the HUD (' + (await hud()) + ')');
/* afternoon: place the clock a few minutes before 14:00 and tap nothing */
await p.evaluate(() => __gift.setHour(13.9));
await p.waitForFunction(() => __gift.state().gh >= 14.02, null, { timeout: 600000, polling: 1000 });
await p.waitForTimeout(1500);
const t14 = await hud(), g14 = await gh();
ok(g14 >= 14.02 && toMin(t14) >= 14 * 60 + 1, 'with nothing tapped the HUD time passes 14:00 (shows ' + t14 + ')');
ok((await p.evaluate(() => __gift.clockMode())) !== 'hold', 'the clock is not held (' + (await p.evaluate(() => __gift.clockMode())) + ')');
/* the night to the next morning */
await p.evaluate(() => __gift.setHour(30.85));
await p.waitForFunction(() => __gift.state().gh >= 31.05, null, { timeout: 600000, polling: 1000 });
await p.waitForTimeout(1500);
const t31 = await hud(), st = await p.evaluate(() => __gift.state());
ok(st.gh >= 31.05 && toMin(t31) >= 7 * 60 + 2 && toMin(t31) < 9 * 60, 'the day runs through dusk and night to the next morning, the HUD reads ' + t31);
ok(!st.ordered && !st.crate1 && st.stage === 'dock', 'and nothing was tapped, ordered or opened on the way');
ok(errs.length === 0 && (await p.evaluate(() => __gift.err())).length === 0, 'zero console errors, no gift error' + (errs[0] ? ' ' + errs[0] : ''));
console.log((fails ? 'FAILED ' : 'OK ') + (n - fails) + ' of ' + n);
await browser.close(); process.exit(fails ? 1 : 0);
