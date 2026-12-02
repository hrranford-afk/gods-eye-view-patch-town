/* Probe page test (headless chromium, software GL: not a device).
   Run: NODE_PATH=$(npm root -g) node games/living-islands/probe/tests/probe-test.js */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
const SHOTS = path.join(HERE, '..', 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 8765 + Math.floor(Math.random() * 500);
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: REPO, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const URL0 = `http://127.0.0.1:${PORT}/games/living-islands/probe/probe.html?short=1`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  for (const [w, h] of [[390, 844], [1180, 820]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0);
    const noScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    ok(await noScroll(), w + ': no sideways scroll on the start screen');
    const sizes = await p.$$eval('button', bs => bs.filter(b => b.offsetParent).map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)));
    ok(sizes.length >= 6 && sizes.every(s => s >= 52), w + ': all ' + sizes.length + ' visible buttons >= 52 px (min ' + Math.round(Math.min(...sizes)) + ')');
    await p.screenshot({ path: path.join(SHOTS, `start-${w}.png`) });
    await p.click('#start');
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(SHOTS, `running-${w}.png`) });
    await p.waitForFunction(() => window.__probeResult, null, { timeout: 60000 });
    const r = await p.evaluate(() => window.__probeResult);
    for (const [n, s] of [['control', r.ctl], ['game', r.game]]) {
      /* the empty control must be fast and many-framed; the real game under software GL is very slow (about 1 frame a second), so for it we only require real, finite, correctly ordered numbers (a slow result is a valid result) */
      const strict = n === 'control';
      ok([s.median, s.p95, s.worst, s.fps].every(Number.isFinite) && s.n > (strict ? 20 : 0), w + ' ' + n + ': finite numbers, ' + s.n + ' frames');
      ok(s.median > 1 && (!strict || s.median < 200) && s.p95 >= s.median && s.worst >= s.p95 && s.fps > 0 && s.fps < 400 && (!strict || s.fps > 3), w + ' ' + n + ': plausible median ' + s.median.toFixed(1) + ' p95 ' + s.p95.toFixed(1) + ' worst ' + s.worst.toFixed(1) + ' fps ' + s.fps.toFixed(1));
    }
    const t = r.text;
    for (const need of ['PROXY frame-time probe, not a GPU measurement', 'Scene: Gift first day (high)', 'Do nothing:', 'Game:', 'devicePixelRatio', 'Device:', 'Time:', 'Page: /islands_look.html?game=gift&device=ipad&q=high'])
      ok(t.includes(need), w + ': text has "' + need + '"');
    ok(!/127\.0\.0\.1|localhost|\d+\.\d+\.\d+\.\d+|@/.test(t), w + ': text has no host, IP or email');
    ok(!/Mozilla|\/\d+\.\d+\.\d+/.test(t), w + ': no raw user agent or full version');
    ok(t.split('\n').length <= 10, w + ': text is short (' + t.split('\n').length + ' lines)');
    ok(await noScroll(), w + ': no sideways scroll on the result screen');
    await p.click('#copy'); await p.waitForTimeout(300);
    const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => null);
    ok(clip === t, w + ': Copy result put the text on the clipboard');
    await p.screenshot({ path: path.join(SHOTS, `result-${w}.png`), fullPage: true });
    await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); });
    await p.click('#copy'); await p.waitForTimeout(300);
    ok(await p.isVisible('#txt'), w + ': textarea shown when clipboard refuses');
    await p.click('#again');
    await p.waitForFunction(() => window.__probeResult, null, { timeout: 60000 });
    ok(true, w + ': Run again completes');
    ok(errs.length === 0, w + ': no page errors ' + errs.join('|'));
    await ctx.close();
  }
  /* the Ultra choice: its own button, and the run says ultra in the scene line and the page address */
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0);
    ok(await p.isVisible('button[data-q=ultra]'), 'ultra: the Ultra button is on the start screen');
    const hh = await p.$eval('button[data-q=ultra]', b => b.getBoundingClientRect().height);
    ok(hh >= 52, 'ultra: the Ultra button is at least 52 px tall (' + Math.round(hh) + ')');
    await p.click('button[data-q=ultra]');
    ok((await p.getAttribute('button[data-q=ultra]', 'aria-pressed')) === 'true' && (await p.getAttribute('button[data-q=high]', 'aria-pressed')) === 'false', 'ultra: choosing Ultra turns High off');
    await p.click('#start');
    await p.waitForFunction(() => window.__probeResult, null, { timeout: 60000 });
    const r = await p.evaluate(() => window.__probeResult);
    ok(r.text.includes('Scene: Gift first day (ultra)') && r.text.includes('q=ultra'), 'ultra: the result text names ultra and the page address ends q=ultra');
    ok(errs.length === 0, 'ultra: no page errors ' + errs.join('|'));
    await ctx.close();
  }
  /* extra game switches pass through the probe's own address, and only safe characters survive */
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0 + '&extra=sound%3D0%26x%3D%3Cscript%3E');
    await p.click('#start');
    await p.waitForFunction(() => window.__probeResult, null, { timeout: 60000 });
    const r = await p.evaluate(() => window.__probeResult);
    ok(r.text.includes('&sound=0') && r.text.includes('q=high&sound=0'), 'extra: the game address carries &sound=0 after q=high');
    ok(!r.text.includes('<') && !r.text.includes('>') && r.text.includes('&x=script'), 'extra: unsafe characters are removed from the extra switches');
    ok(errs.length === 0, 'extra: no page errors ' + errs.join('|'));
    await ctx.close();
  }
} finally { await browser.close(); srv.kill(); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
