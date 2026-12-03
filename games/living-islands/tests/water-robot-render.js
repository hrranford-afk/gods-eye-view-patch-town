/* Pictures of the water robot (&water=1): software GL, device scale 2. Run: NODE_PATH=/opt/node22/lib/node_modules node tests/water-robot-render.js [out=dir] [only=a,b]
   Writes water-34.png (three-quarter view on the sand), water-screws.png (close on the two screws), water-hands.png (down between the hulls from the bow: the two hands of the screws; the page camera cannot go under the ground, so this is from above, not below), water-scene.png (in the camp with a land robot for scale).
   Software GL does not draw the sea surface, so the machine is shot on the sand, where it stands on its screws. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const OUT = arg('out') || path.join(ROOT, 'shots', 'water-robot'); fs.mkdirSync(OUT, { recursive: true });
const only = arg('only') ? arg('only').split(',') : null, want = k => !only || only.indexOf(k) >= 0;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c2 = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&q=low&device=desktop&water=1&glide=0&giftsave=0&ui=0');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { });
await p.waitForFunction(() => window.__water, null, { timeout: 60000 });
const S = (f, a) => p.evaluate(f, a);
const shoot = async name => { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, name + '.png') }); console.log('wrote', name); };
const view = async (x, z, dist, phi, theta, fov, ty) => { await S(v => { __li.setView(v); __gift.focus(v.tx, v.tz, v.dist, v.theta, v.phi); }, { tx: x, tz: z, dist, phi, theta, fov: fov || 40, ty: ty || 0 }); await p.waitForTimeout(3000); };   /* the page camera stays 9 m away at least: a narrow field of view is the close-up */
await p.addStyleTag({ content: 'body>*:not(canvas){display:none!important}' });   /* the pictures are of the machine: the cards and the HUD are hidden */
await S(() => { try { __boat.setMode('docked'); } catch (e) { /* no boat layer */ } });
let st = await S(() => __water.state());
console.log('tris', await S(() => __water.tris()), 'state', JSON.stringify(st).slice(0, 400));
/* stand it on the sand at its berth, part way through a turn of the screws, scoop up */
await S(() => { __water.hold(true); const b = __water.state().berth; __water.pose(b.x, b.z, b.yaw + Math.PI, 1.1, -1.1, -.5, null);   /* bow to the sea, so that the low camera stands over the water side */ });
st = await S(() => __water.state());
const th = +(arg('th') || 0);
if (arg('sweep')) { for (let k = 0; k < 6; k++) { await view(st.x, st.z, 5, .35, st.yaw + k * 1.05); await shoot('sweep-' + k); } }
else {
  const ty = st.y + .45; await S(() => { try { __gift.setHour(10.5); } catch (e) { /* the hour stays */ } }); await p.waitForTimeout(1500);
  if (want('34')) { await view(st.x, st.z, 10, +(arg('p1') || .68), st.yaw + (+(arg('t1') || .5)) + th, +(arg('f1') || 17), ty); await shoot('water-34'); }
  if (want('screws')) { await view(st.x, st.z, 9.5, +(arg('p2') || .72), st.yaw + (+(arg('t2') || .3)) + th, +(arg('f2') || 8), ty - .2); await shoot('water-screws'); }
  if (want('hands')) { await view(st.x, st.z, 9.5, +(arg('p3') || 1.05), st.yaw + (+(arg('t3') || 0)) + th, +(arg('f3') || 11), ty - .15); await shoot('water-hands'); }
  if (want('scene')) {
    await S(() => { __water.hold(false); });
    /* run the camp and the job together until it is putting a piece ashore, then a little more so a land robot is on its way */
    let s2 = await S(() => __water.state()), tries = 0;
    while (!(s2.state === 'drop' && s2.scoop > .3) && tries < 600) { s2 = await S(() => __water.advance(1)); tries++; }
    console.log('scene after', tries, 's:', JSON.stringify({ state: s2.state, load: s2.load, delivered: s2.delivered, afloat: s2.afloat }));
    /* then on, a second at a time, until a land robot is close by (it comes for the pile that was put ashore) */
    const nearest = async () => { const w = await S(() => __water.state()), rb = await S(() => __li.campstart.rt().robots().map(r => ({ x: r.x, z: r.z, state: r.state }))); let m = { d: 1e9 }; for (const r of rb) { const d = Math.hypot(r.x - w.x, r.z - w.z); if (d < m.d) m = { d, x: r.x, z: r.z, state: r.state }; } return { w, m }; };
    let nr = await nearest(), t2 = 0; const maxd = +(arg('maxd') || 6.5);
    while (nr.m.d > maxd && t2 < 900) { await S(() => __water.advance(1)); nr = await nearest(); t2++; }
    await S(() => { __water.hold(true); }); s2 = nr.w; const m = nr.m; console.log('water robot', JSON.stringify({ state: s2.state, load: s2.load, delivered: s2.delivered, afloat: s2.afloat }), 'after', t2, 's more');
    console.log('nearest land robot', JSON.stringify(m));
    const k = m.d < 30 ? .5 : 0;
    await view(s2.x + (m.x - s2.x) * k, s2.z + (m.z - s2.z) * k, 11, .5, +(arg('t4') || 2.2) + Math.atan2(m.x - s2.x, m.z - s2.z) + Math.PI / 2, +(arg('f4') || 30), s2.y + .3); await shoot('water-scene');
  }
}
console.log('console errors:', errs.length, errs.slice(0, 3).join(' | ').slice(0, 400));
await browser.close();
