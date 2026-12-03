/* Probe ?log=1 test (headless chromium, software GL: not a device).
   Checks: the default page is unchanged (no LOG block), and ?log=1 adds the freeze log with offsets, the game state and the game events.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/probe/tests/probe-log-test.js */
import { createRequire } from 'node:module';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
const PORT = 9700 + Math.floor(Math.random() * 200);
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: REPO, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const BASE = `http://127.0.0.1:${PORT}/games/living-islands/probe/probe.html?short=1`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--no-sandbox'] });
try {
  /* 1. default: no log, no hook, the text is the old short text */
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '&q=low'); await p.click('button[data-q=low]'); await p.click('#start');
    await p.waitForFunction(() => window.__probeResult, null, { timeout: 90000 });
    const r = await p.evaluate(() => ({ t: window.__probeResult.text, hooked: !!document.getElementById('frame').contentWindow.__probeHooked, logText: window.__probeResult.game.logText }));
    ok(!/LOG \(/.test(r.t) && r.logText === undefined, 'default: no LOG block in the result text');
    ok(r.t.split('\n').length <= 10, 'default: the text is still at most 10 lines (' + r.t.split('\n').length + ')');
    ok(errs.length === 0, 'default: no page errors ' + errs.join('|'));
    await ctx.close();
  }
  /* 2. ?log=1: a LOG block, the game is hooked, a deliberate 450 ms freeze inside a game timer is found with its offset and the timer that ran */
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '&log=1'); await p.click('button[data-q=low]'); await p.click('#start');
    /* once the game frame is hooked, put four 450 ms busy timers into it (through its own, wrapped setTimeout) */
    await p.waitForFunction(() => { const f = document.getElementById('frame'); try { return f.contentWindow.__probeHooked === 1; } catch (e) { return false; } }, null, { timeout: 60000 });
    await p.evaluate(() => { const w = document.getElementById('frame').contentWindow; [300, 1300, 2300, 3300].forEach(d => w.setTimeout(function stallTest() { const t = performance.now(); while (performance.now() - t < 450); }, d)); });
    await p.waitForFunction(() => window.__probeResult, null, { timeout: 90000 });
    const r = await p.evaluate(() => ({ t: window.__probeResult.text, g: window.__probeResult.game }));
    ok(/LOG \(\?log=1\)/.test(r.t), 'log: the text has the LOG block');
    ok(/Frames over 50 ms: \d+/.test(r.t), 'log: it lists the frames over 50 ms');
    ok(/Freeze 1: \d+ ms, ended at [\d.]+ s \(began about [\d.]+ s\)/.test(r.t), 'log: the worst freeze has its offset');
    ok(/state then: \{[^}]*"stage":"/.test(r.t), 'log: the game state at that moment names the stage');
    ok(/"qual":"low"/.test(r.t), 'log: the quality tier is in the state');
    ok(/changed in the last half second:/.test(r.t), 'log: it says what changed in the last half second');
    ok(/timer ran \d+ ms/.test(r.t) && /stallTest/.test(r.t), 'log: the slow game timer (stallTest) is named with its time');
    ok(/setTimeout \d+ ms/.test(r.t) || /Slow game callbacks/.test(r.t), 'log: game events are listed');
    ok(!/127\.0\.0\.1|localhost|@/.test(r.t), 'log: no host or email in the text');
    ok(r.t.split('\n').length <= 60, 'log: the text stays short (' + r.t.split('\n').length + ' lines)');
    ok(r.g.n > 0 && Number.isFinite(r.g.median), 'log: the normal numbers are still there');
    ok(errs.length === 0, 'log: no page errors ' + errs.join('|'));
    await ctx.close();
  }
} finally { await browser.close(); srv.kill(); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
