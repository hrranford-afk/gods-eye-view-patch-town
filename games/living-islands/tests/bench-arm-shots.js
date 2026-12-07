/* THE WORKBENCH crab's arm, close pictures from the owner's iPad angle (high above, a little behind the crab) and one side-on, on one quality tier.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/bench-arm-shots.js [high|low] [outdir]   (slow: allow 30 minutes, detached) */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tier = process.argv[2] || 'high', OUT = path.join(ROOT, process.argv[3] || 'shots/bench/b3'); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c.newPage(); p.setDefaultTimeout(1800000); p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&bench=1');
await p.waitForFunction(() => window.__bench && __bench.ready() && __bench.crab().ready, null, { timeout: 1800000, polling: 1000 });
if (tier === 'low') { await p.evaluate(() => __li.setQuality('low')); await p.waitForTimeout(8000); }
await p.evaluate(() => __bench.tap());
const frames = async k => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
const look = async side => p.evaluate(side => { const cr = __bench.crab(), w = __bench.world(), v = w.localToWorld(new THREE.Vector3(cr.x, 0, cr.z)), yaw = __bench.site().yaw + cr.yaw;
  const th = side ? yaw + Math.PI / 2 : yaw + Math.PI + .35, phi = side ? .25 : 1.05; if (__gift.own) __gift.own('shots'); __gift.focus(v.x + Math.sin(yaw) * .5, v.z + Math.cos(yaw) * .5, 9, th, phi); }, side);
const at = [['s03_batten', "/^Step 3 /.test(__bench.say()) && __bench.held() && __bench.hand()[1] > 1.4"],
  ['s08_screw', "/^Step 8 /.test(__bench.say()) && __bench.tool() === 'driver' && Object.values(__bench.where()).includes('driver')"],
  ['s10_screw', "/^Step 10 /.test(__bench.say()) && __bench.tool() === 'driver' && Object.values(__bench.where()).includes('driver')"]];
for (const [name, f] of at) {
  const t = await p.evaluate(fs => __bench.runTo(new Function('return ' + fs), 3000), f); console.log(name, 'after', t.toFixed(0), 's', await p.evaluate(() => __bench.say()));
  await look(false); await frames(40); await p.waitForTimeout(3000); await p.screenshot({ path: path.join(OUT, tier + '_' + name + '.png') });
  if (name === 's08_screw') { await look(true); await frames(40); await p.waitForTimeout(3000); await p.screenshot({ path: path.join(OUT, tier + '_' + name + '_side.png') }); }
}
console.log('arm', JSON.stringify(await p.evaluate(() => __bench.armInfo ? __bench.armInfo() : null)));
await browser.close();
