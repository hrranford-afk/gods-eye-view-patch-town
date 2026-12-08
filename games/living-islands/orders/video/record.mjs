// V1 recorder. node games/living-islands/orders/video/record.mjs   (needs: npm i playwright; npx playwright install chromium)
const { chromium } = require('playwright'); const path = require('path');
const B = 'https://hrranford-afk.github.io/gods-eye-view-patch-town/living-islands-lab/';
const CLIPS = [
  ['bench', 'bench-h/islands_look.html?game=gift&level=1&bench=1&benchrate=6', 'Build the bench'],
  ['bin', 'store-a/islands_look.html?game=gift&level=1&store=1&storerate=6', 'Build the stone bin'],
  ['store1', 'store-b/islands_look.html?game=gift&level=1&store=2&storerate=6', 'Build the stone store (part 1)'],
  ['roof', 'store-c/islands_look.html?game=gift&level=1&store=3&storerate=8', 'Build the stone store (part 2)']];
const args = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
(async () => {
  const only = process.argv[2];
  for (const [name, url, btn] of CLIPS) {
    if (only && only !== name) continue;
    const b = await chromium.launch({ headless: false, args });
    const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: path.join(__dirname, 'raw', name), size: { width: 1920, height: 1080 } } });
    const p = await c.newPage(); await p.goto(B + url);
    await p.getByRole('button', { name: btn, exact: true }).waitFor({ timeout: 180000 });
    const t0 = Date.now(); await p.getByRole('button', { name: btn, exact: true }).click();
    while (Date.now() - t0 < 360000) { await p.waitForTimeout(2000); if (await p.evaluate(() => / is built\./.test(document.body.innerText))) { await p.waitForTimeout(5000); break; } }
    console.log(name, 'done after', Math.round((Date.now() - t0) / 1000), 's');
    await c.close(); await b.close();
  }
})();
