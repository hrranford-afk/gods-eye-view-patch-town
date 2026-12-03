/* Pictures of the camp and shore dressing (dress.js): software GL, device scale 2. Run: NODE_PATH=/opt/node22/lib/node_modules node tests/dress-render.js [mode=after|before] [out=dir] [tag=r1] [only=wide,dusk,bench]
   mode=after (the default) opens the Gift with &dress=1, works out three cameras from the plan (wide camp; the lantern way at dusk; close on the bench and props), writes them to <out>/cams.json
   and shoots <tag>-wide.png, <tag>-dusk.png, <tag>-bench.png. mode=before opens the same page with &dress=0 and shoots before-*.png from the SAME cameras (read from cams.json).
   Software GL does not draw the sea surface. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const OUT = arg('out') || path.join(ROOT, 'shots', 'dress'); fs.mkdirSync(OUT, { recursive: true });
const mode = arg('mode') || 'after', tag = mode === 'before' ? 'before' : (arg('tag') || 'after'), q = arg('q') || 'high';
const only = arg('only') ? arg('only').split(',') : null, want = k => !only || only.indexOf(k) >= 0;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c2 = await browser.newContext({ viewport: { width: 1000, height: 640 }, deviceScaleFactor: 2 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&q=' + q + '&glide=0&giftsave=0&ui=0&dress=' + (mode === 'before' ? '0' : '1') + (arg('extra') ? '&' + arg('extra') : ''));
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { });
const S = (f, a) => p.evaluate(f, a);
if (mode !== 'before') { await p.waitForFunction(() => window.__dress && (__dress.ready() || __dress.err()), null, { timeout: 120000 }); const e = await S(() => __dress.err()); if (e) { console.log('dress error:', e); await browser.close(); process.exit(1); } }
await p.addStyleTag({ content: 'body>*:not(canvas){display:none!important}' });
const shoot = async name => { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, tag + '-' + name + '.png') }); console.log('wrote', tag + '-' + name); };
const view = async v => { await S(v2 => { __li.setView(v2); __gift.focus(v2.tx, v2.tz, v2.dist, v2.theta, v2.phi); }, v); await p.waitForTimeout(2500); };
const hour = async h => { await S(g => { try { __gift.setHour(g); } catch (e) { /* the hour stays */ } }, h); await p.waitForTimeout(1500); };
let cams;
const camFile = path.join(OUT, 'cams.json');
if (mode === 'before') cams = JSON.parse(fs.readFileSync(camFile, 'utf8'));
else {
  const d = await S(() => ({ bench: __dress.bench(), posts: __dress.posts(), path: __dress.path(), counts: __dress.counts(), tris: __dress.tris(), meshes: __dress.meshes(), est: __dress.estimate(), tier: __dress.tier(), hash: __dress.hash(), yard: (() => { const y = __li.campstart.rt().yard(); return { x: y.x, z: y.z }; })() }));
  console.log('dress', JSON.stringify({ tier: d.tier, tris: d.tris, est: d.est, meshes: d.meshes, hash: d.hash, counts: d.counts })); console.log('parts', JSON.stringify(await S(() => __dress.parts())));
  const dry = d.path.filter(q2 => q2.dry), a = d.path[0], b = dry[dry.length - 1], mid = dry[Math.floor(dry.length * .5)], H = async (x, z) => S(v => __li.H(v[0], v[1]), [x, z]);
  const along = Math.atan2(b.x - a.x, b.z - a.z);
  /* find the hour of dusk: the sun about two degrees under the horizon, when most lamps are lit and there is still colour in the sky */
  let dusk = 19.5; for (let h = 17; h <= 22; h += .1) { await S(g => { __gift.setHour(g); }, h); await p.waitForTimeout(120); const e = await S(() => __dress.elev()); if (e !== null && e < +(arg('duskElev') || -.5)) { dusk = h; break; } }
  cams = { dusk, day: +(arg('day') || 17.6),
    wide: { tx: (a.x + b.x) / 2 + (d.yard.x - a.x) * .3, tz: (a.z + b.z) / 2 + (d.yard.z - a.z) * .3, dist: 30, phi: .5, theta: along + 2.2, fov: 34, ty: await H(mid.x, mid.z) },
    duskCam: { tx: mid.x, tz: mid.z, dist: 17, phi: .3, theta: along + Math.PI + .35, fov: 36, ty: (await H(mid.x, mid.z)) + .8 },
    bench: d.bench ? { tx: d.bench.x, tz: d.bench.z, dist: 8.5, phi: .3, theta: d.bench.yaw - .5, fov: 30, ty: (await H(d.bench.x, d.bench.z)) + .9 } : null };
  for (const k of ['wide', 'duskCam', 'bench']) for (const f of ['dist', 'phi', 'theta', 'fov']) { const v = arg(k + '.' + f); if (v !== undefined && cams[k]) cams[k][f] = f === 'theta' ? cams[k][f] + (+v) : +v; }
  fs.writeFileSync(camFile, JSON.stringify(cams, null, 1));
}
try { await S(() => { __boat.setMode('docked'); }); } catch (e) { /* no boat layer */ }
if (want('wide')) { await hour(cams.day); await view(cams.wide); await shoot('wide'); }
if (want('bench') && cams.bench) { await hour(cams.day); await view(cams.bench); await shoot('bench'); }
if (want('dusk')) { await hour(cams.dusk); if (mode !== 'before') { await S(() => __dress.settle()); console.log('dusk hour', cams.dusk, 'sun', await S(() => __dress.elev()), 'lit', await S(() => __dress.lit()), 'of', await S(() => __dress.lamps().length)); } await view(cams.duskCam); await shoot('dusk'); }
console.log('console errors:', errs.length, errs.slice(0, 3).join(' | ').slice(0, 600));
await browser.close();
