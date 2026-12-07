/* Take pictures of the live game with a headless browser and TAP the button itself, no person needed.
   Needs Node and the 'playwright' package with its Chromium. If they are not installed, STOP and say so:
   installing them is a download, and downloads are the owner's decision.
   Run from games/living-islands:   node orders/shots/shot_playwright.js */
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('NO PLAYWRIGHT: ' + e.message.split('\n')[0] + '\nUse shot_safari.sh instead, or ask the owner about installing it.'); process.exit(2); }
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'https://hrranford-afk.github.io/gods-eye-view-patch-town/living-islands-lab/bench-b/islands_look.html?game=gift&level=1&bench=1';
(async () => {
  const b = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
  const c = await b.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
  await c.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); let ok = false; for (let i = 0; i < 60 && !ok; i++) { await p.waitForTimeout(2000); ok = await p.evaluate(() => /Build the bench top/.test(document.body.innerText)); }
  await p.screenshot({ path: path.join(OUT, 'p01_ready.png') }); if (!ok) { console.log('the button never appeared'); process.exit(1); }
  await p.getByText('Build the bench top').tap(); const t0 = Date.now();
  for (const [s, name] of [[30, 'p02_30s'], [90, 'p03_90s'], [180, 'p04_180s']]) { await p.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0))); await p.screenshot({ path: path.join(OUT, name + '.png') });
    console.log(name, await p.evaluate(() => (document.body.innerText.match(/Step \d+ of 12[^\n]*|The bench top is built[^\n]*/) || ['?'])[0])); }
  console.log('page errors', errs.length); await b.close();
})();
