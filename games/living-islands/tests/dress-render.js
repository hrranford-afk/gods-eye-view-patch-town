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
const arg = k => { const a = process.argv.find(q2 => q2.startsWith(k + '=')); return a === undefined ? undefined : a.slice(k.length + 1); };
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
  console.log('dress', JSON.stringify({ tier: d.tier, tris: d.tris, est: d.est, meshes: d.meshes, hash: d.hash, counts: d.counts })); console.log('parts', JSON.stringify(await S(() => __dress.parts())), JSON.stringify(await S(() => ({ url: location.search, j: __dress.jetty(), y: __dress.yard(), water: !!window.__water, pth: __dress.plan().path.filter((q2, i) => i % 10 === 0).map(q2 => q2.x.toFixed(1) + ',' + q2.z.toFixed(1) + ',' + __li.H(q2.x, q2.z).toFixed(2)).join(' '), by: (() => { const by = {}; for (const k of __dress.keep()) by[k.what] = (by[k.what] || 0) + 1; return by; })(), heaps: __dress.keep().filter(k => k.what === 'heap').map(k => k.ax !== undefined ? 'cap' : [k.x.toFixed(1), k.z.toFixed(1), k.r].join(',')).join(' ') }))));
  const dry = d.path.filter(q2 => q2.dry), a = d.path[0], b = dry[dry.length - 1], mid = dry[Math.floor(dry.length * .5)], H = async (x, z) => S(v => __li.H(v[0], v[1]), [x, z]);
  const along = Math.atan2(b.x - a.x, b.z - a.z);
  /* find the hour of dusk: the sun about two degrees under the horizon, when most lamps are lit and there is still colour in the sky */
  let dusk = 19.5; for (let h = 17; h <= 22; h += .1) { await S(g => { __gift.setHour(g); }, h); await p.waitForTimeout(120); const e = await S(() => __dress.elev()); if (e !== null && e < +(arg('duskElev') || -.5)) { dusk = h; break; } }
  const J = await S(() => __dress.jetty());
  cams = { dusk, day: +(arg('day') || 18.3), sheen: { tx: J.x - J.dx * 1.5, tz: J.z - J.dz * 1.5 + 4, dist: 15, phi: .42, theta: Math.atan2(J.dx, J.dz) + Math.PI + .5, fov: 34, ty: .6 },
    wide: { tx: mid.x * .7 + d.yard.x * .3, tz: mid.z * .7 + d.yard.z * .3, dist: 33, phi: .52, theta: along + 2.2, fov: 36, ty: await H(mid.x, mid.z) },
    duskCam: { tx: mid.x, tz: mid.z, dist: 17, phi: .3, theta: along + Math.PI + .35, fov: 36, ty: (await H(mid.x, mid.z)) + .8 },
    bench: d.bench ? { tx: d.bench.x, tz: d.bench.z, dist: 8.5, phi: .3, theta: d.bench.yaw - .5, fov: 30, ty: (await H(d.bench.x, d.bench.z)) + .9 } : null };
  for (const k of ['wide', 'duskCam', 'bench']) for (const f of ['dist', 'phi', 'theta', 'fov']) { const v = arg(k + '.' + f); if (v !== undefined && cams[k]) cams[k][f] = f === 'theta' ? cams[k][f] + (+v) : +v; }
  fs.writeFileSync(camFile, JSON.stringify(cams, null, 1));
}
try { await S(() => { __boat.setMode('docked'); }); } catch (e) { /* no boat layer */ }
if (want('wide')) { await hour(cams.day); await view(cams.wide); await shoot('wide'); }
if (want('bench') && cams.bench) { await hour(cams.day); await view(cams.bench); await shoot('bench'); }
if (want('sheen') && cams.sheen) { await hour(cams.day); await view(cams.sheen); if (arg('sheenK') && mode !== 'before') await S(k => __dress.sheenK(k), +arg('sheenK')); await shoot('sheen'); if (mode !== 'before') await S(() => __dress.sheenK(1)); }
if (want('barge')) { const st = await S(() => window.__water ? (__water.hold(true), __water.state()) : null); if (st) { await S(b => { __water.pose(b.berth.x, b.berth.z, b.berth.yaw + Math.PI, 1.1, -1.1, -.5, null); }, st); const s2 = await S(() => __water.state()); await hour(cams.day); await view({ tx: s2.x, tz: s2.z, dist: 9, phi: .5, theta: s2.yaw + .6, fov: 22, ty: s2.y + .4 }); console.log('barge weathered:', await S(() => __dress.barge())); await shoot('barge'); } else console.log('no water robot on this page'); }
if (want('dusk')) { await hour(cams.dusk); if (mode !== 'before') { await S(() => __dress.settle()); console.log('dusk hour', cams.dusk, 'sun', await S(() => __dress.elev()), 'lit', await S(() => __dress.lit()), 'of', await S(() => __dress.lamps().length)); } await view(cams.duskCam); await shoot('dusk'); }
console.log('console errors:', errs.length, errs.slice(0, 3).join(' | ').slice(0, 600));
await browser.close();
