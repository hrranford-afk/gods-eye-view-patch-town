/* THE ONE LINK, page test: headless chromium on software GL (swiftshader), not a device. Slow: allow 15 minutes.
   Run: NODE_PATH=/opt/node22/lib/node_modules node tests/one-link-page-test.js
   ?game=gift&level=1 on its own is the whole current game: it loads the same script files as the long link
   ?game=gift&level=1&traffic=1&crew=1&moods=1&water=1&dress=1&grip=1 (the stock line comes with level=1), with zero console errors.
   Each part is still switched off with =0 (checked with &crew=0). The grip layer (arms and claws) IS implied since 5 December; &grip=0 switches it off.
   Players see no developer panel: the crew panel is hidden without &dev=1 and shown with it. */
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
async function look(qs) {
  const c2 = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = []; p.setDefaultTimeout(900000);
  p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { });
  await p.waitForFunction(() => !window.__crew || __crew.started() || __crew.broken(), null, { timeout: 300000, polling: 500 }).catch(() => { });
  const r = await p.evaluate(() => ({
    scripts: [...document.scripts].map(s => s.getAttribute('src')).filter(Boolean).sort(), search: location.search, gerr: __gift.err(),
    crew: typeof window.__crew, grip: typeof window.__grip, traffic: !!(window.LI_TRAFFIC && LI_TRAFFIC.glue && LI_TRAFFIC.glue.on()), moods: !!window.LI_MOODS, water: !!window.LI_WATER_ROBOT, dress: !!window.LI_DRESS, stock: [...document.scripts].some(s => /stock_line\.js/.test(s.src)),
    started: !!(window.__crew && __crew.started()), panel: (() => { const e = document.getElementById('crew-hud'); return e ? getComputedStyle(e).display !== 'none' : null; })(), say: !!document.getElementById('crew-say'),
    gripCap: (() => { const st = [...document.querySelectorAll('style')].some(s => /#grip-cap\{display:none/.test(s.textContent)); return st; })()
  }));
  await p.close(); await c2.close(); return Object.assign(r, { errs });
}
const LONG = '?game=gift&level=1&traffic=1&crew=1&moods=1&water=1&dress=1&grip=1', BARE = '?game=gift&level=1';
const a = await look(BARE), b = await look(LONG);
ok(a.errs.length === 0 && a.gerr.length === 0, 'the bare link ' + BARE + ': zero console errors, no gift error' + (a.errs[0] ? ' ' + a.errs[0] : ''));
ok(b.errs.length === 0 && b.gerr.length === 0, 'the long link: zero console errors, no gift error' + (b.errs[0] ? ' ' + b.errs[0] : ''));
ok(JSON.stringify(a.scripts) === JSON.stringify(b.scripts) && a.scripts.length > 20, 'the bare link loads the same ' + a.scripts.length + ' script files as the long link' + (JSON.stringify(a.scripts) === JSON.stringify(b.scripts) ? '' : ': only bare [' + a.scripts.filter(x => !b.scripts.includes(x)) + '] only long [' + b.scripts.filter(x => !a.scripts.includes(x)) + ']'));
ok(a.crew === 'object' && a.traffic && a.moods && a.water && a.dress && a.stock, 'the bare link has the crew, traffic, the moods, the water robot, the dressing and the stock line (crew ' + a.crew + ', traffic ' + a.traffic + ', moods ' + a.moods + ', water ' + a.water + ', dress ' + a.dress + ', stock line ' + a.stock + ')');
ok(a.started, 'on the bare link the crew starts by itself');
ok(a.grip === 'object' && a.scripts.some(s => /grip_view/.test(s)) && a.scripts.some(s => /grip_model/.test(s)), 'the grip layer is implied by the bare link (grip ' + a.grip + ', its two files are fetched)');
ok(a.panel === false && a.say && a.gripCap, 'players see no developer panel: the crew panel is hidden, the one plain line exists, the grip caption is hidden');
const c = await look(BARE + '&crew=0');
ok(c.crew === 'undefined' && !c.scripts.some(s => /crew/.test(s)) && c.errs.length === 0 && c.moods && c.dress, '&crew=0 still switches the crew off (no crew file fetched, zero console errors, the rest stays on)' + (c.errs[0] ? ' ' + c.errs[0] : ''));
const g0 = await look(BARE + '&grip=0');
ok(g0.grip === 'undefined' && !g0.scripts.some(s => /grip/.test(s)) && g0.crew === 'object' && g0.errs.length === 0, '&grip=0 switches the grip layer off (no grip file fetched, the crew stays on, zero console errors)' + (g0.errs[0] ? ' ' + g0.errs[0] : ''));
const d = await look(BARE + '&dev=1');
ok(d.panel === true && d.errs.length === 0, '&dev=1 shows the crew panel (a developer tool)');
console.log((fails ? 'FAILED ' : 'OK ') + (n - fails) + ' of ' + n);
await browser.close(); process.exit(fails ? 1 : 0);
