/* Pictures of the lookout robot (&spotter=1): software GL, 1200 x 800. Run: NODE_PATH=$(npm root -g) node tests/spotter-render.js [out=dir] [sweep=1]
   Writes spotter-dock.png (the lookout at its post beside the dock, head turned across the sea), spotter-yard.png (the camp's own robots and the lookout in one wide view),
   spotter-alert.png (weather due: lamp blinking, head turned to the weather, standing further up the beach). sweep=1 writes a contact set of angles to pick from. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const OUT = arg('out') || path.join(ROOT, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(300000);
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&q=low&device=desktop&spotter=1&glide=0&giftsave=0');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { });
await p.waitForFunction(() => window.__spotter && __spotter.load() === 'ok', null, { timeout: 300000 });
const S = (f, a) => p.evaluate(f, a);
const shoot = async name => { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, name + '.png') }); console.log('wrote', name); };
const view = async (x, z, dist, phi, theta) => { await S(a => __gift.focus(a[0], a[1], a[2], a[4], a[3]), [x, z, dist, phi, theta]); await p.waitForTimeout(3500); };   /* the gift's own camera move (the boat layer holds the plain camera) */
await S(() => { try { __boat.setMode('docked'); } catch (e) { /* no boat layer */ } });   /* the boat layer keeps the camera on a driven boat; the pictures want the lookout */
await S(() => { __li.setTide(0.5); });   /* a mid tide held for the pictures, so that the post is the tide line and not the highest ground */
await S(() => __spotter.advance(90));                     /* it walks to its post (the same stepping, run faster) */
let st = await S(() => __spotter.state());
/* wait (stepping) until the head is well to one side, so the turn shows */
for (let k = 0; k < 40 && Math.abs(st.head) < 0.45; k++) { await S(() => __spotter.advance(1)); st = await S(() => __spotter.state()); }
console.log('post', JSON.stringify(st.post), 'head', st.head.toFixed(2), 'yaw', st.yaw.toFixed(2));
if (arg('sweep')) {
  for (const [nm, d, th] of [['0', 9, 0], ['1', 9, 1.2], ['2', 9, 2.4], ['3', 9, 3.6], ['4', 9, 4.8], ['5', 9, 6.0]]) { await view(st.x, st.z, d, 0.45, st.yaw + +th); await shoot('sweep-' + nm); }
} else {
  const th = +(arg('th') || 2.4);
  await view(st.x, st.z, 11, 0.42, st.yaw + th); await shoot('spotter-dock');
  /* the camp's own robots and the lookout in one view: run the camp routine forward (its own sim, as the camp's tests do) until a robot works the shore near the post */
  const near = async () => S(a => { const rb = __li.campstart.rt().robots().map(r => ({ x: r.x, z: r.z, state: r.state })); let m = { d: 1e9 }; for (const r of rb) { const d = Math.hypot(r.x - a.x, r.z - a.z); if (d < m.d) m = { d, x: r.x, z: r.z, state: r.state }; } return m; }, st);
  let nr = await near(), tries = 0;
  while (nr.d > +(arg('maxd') || 16) && tries < 120) { await S(() => __li.campstart.rt().advance(10)); nr = await near(); tries++; }
  console.log('nearest camp robot', JSON.stringify(nr), 'after', tries * 10, 's of camp routine');
  const mx = (nr.x + st.x) / 2, mz = (nr.z + st.z) / 2;
  await view(mx, mz, Math.max(16, nr.d * 1.9), 0.5, st.yaw + (+(arg('wth') || 2.4))); await shoot('spotter-yard');
  await S(() => __gift.setHour(31.1)); await S(() => __spotter.advance(45)); await p.waitForTimeout(800);
  st = await S(() => __spotter.state()); console.log('alert', st.mode, st.lamp, st.head.toFixed(2), JSON.stringify(st.post));
  await view(st.x, st.z, 11, 0.42, st.yaw + th); await shoot('spotter-alert');
}
await browser.close();
