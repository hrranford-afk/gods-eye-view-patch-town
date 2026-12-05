/* THE ROLLER'S TELESCOPIC HEAD, VERSION 1 (head.js, head/head_model.js; since 5 December only behind &headv=1: the default is mounts.js, tested in mounts-page-test.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/head-page-test.js [only=1,2,3]      (slow: allow 15 minutes; one page test at a time)
   1 flag OFF is unchanged: the default look page keeps hash 8d962c0c and 88,790 triangles and fetches no head file, also with &head=demo in the URL (not a gift page)
   2 the demo on the low tier at a portrait tablet (&q=low&head=demo, 700x1000): the head exists (three tubes, a lens, on the rig's own head node, in the scene, a few hundred triangles), the level HUD is hidden,
     the captions go through a to f, the neck really travels, and a real tap on the ground turns the head toward that point (measured on the drawn head), zero console errors
   3 the plain link with the switch on the low tier (?game=gift&level=1&q=low&headv=1): parked in its bay the pole is right down; the head exists on the roller, a tap turns its yaw toward the tapped point, the crew and the grip report no error, zero console errors */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const NOISE = /GL Driver|GPU stall|ReadPixels/, HEADREQ = u => /head(_model)?\.js|mounts(_model)?\.js/.test(u);
const sleep = ms => new Promise(r => setTimeout(r, ms)), __roomOk = s => s.s.height <= .1;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function load(qs, size) {
  const c = await browser.newContext({ viewport: size || { width: 1180, height: 820 } });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  return { p, c, errs, reqs };
}
const snap = p => p.evaluate(() => ({ s: __head.state(), d: __head.drawn(), b: __head.body(), cap: __head.caption(), errs: __head.errs(), taps: __head.taps(), last: __head.lastTap() }));
/* a real tap at a screen point; then the best agreement, over the next while, between the head's yaw and the yaw that points at the tapped ground point (the model's own aim), and between the drawn face and the true direction */
async function tapAndWatch(p, sx, sy, secs) {
  const g = await p.evaluate(([x, y]) => __head.groundAt(x, y), [sx, sy]); if (!g) return { g: null };
  const before = await snap(p); await p.mouse.click(sx, sy); let best = { err: 9, dot: -1 }, mood = null;
  for (let t = 0; t < secs; t++) { await sleep(1000); const r = await p.evaluate(gp => { const M = __head.model(), B = __head.body(), a = __head.MD.aim(M, B, M.target || gp), d = __head.drawn(), dx = gp.x - d.head[0], dz = gp.z - d.head[2], l = Math.hypot(dx, dz) || 1, fl = Math.hypot(d.face[0], d.face[2]) || 1;
    return { mood: M.mood, err: Math.abs(__head.MD.wrap(M.yaw - a.yaw)), far: a.far, dot: (d.face[0] * dx + d.face[2] * dz) / (l * fl), tgt: M.target, taps: __head.taps() }; }, g);
    if (r.mood === 'tap') { mood = 'tap'; if (r.err < best.err) best = r; if (r.err < .06) break; } else if (mood === 'tap') break; }
  return { g, before, best, mood };
}

if (want(1)) {
  const a = await load('?ui=0&q=high&seed=1122');
  const r = await a.p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris, head: typeof window.__head, lib: typeof window.LI_HEAD, model: typeof window.LI_HEAD_MODEL }));
  ok(r.hash === '8d962c0c' && r.tris === 88790, '1 flag off: the default look page keeps hash 8d962c0c and 88,790 triangles (' + r.hash + ', ' + r.tris + ')');
  ok(r.head === 'undefined' && r.lib === 'undefined' && r.model === 'undefined' && !a.reqs.some(HEADREQ), '1 flag off: no head global, no head file fetched'); ok(a.errs.length === 0, '1 flag off: zero console errors ' + a.errs.slice(0, 2).join(' | ')); await a.c.close();
  const b = await load('?ui=0&q=high&seed=1122&head=demo&level=1');
  const r2 = await b.p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris, head: typeof window.__head }));
  ok(r2.head === 'undefined' && !b.reqs.some(HEADREQ) && r2.hash === '8d962c0c' && r2.tris === 88790, '1 &head=demo on a look page (not a gift page) loads nothing and the look is unchanged (' + r2.hash + ', ' + r2.tris + ')'); await b.c.close();
}
if (want(2)) {
  const { p, c, errs, reqs } = await load('?game=gift&level=1&q=low&head=demo&headrate=4&headv=1', { width: 700, height: 1000 });
  await p.waitForFunction(() => window.__head && __head.ready(), null, { timeout: 900000 });
  const s0 = await snap(p), d = s0.d;
  ok(reqs.some(HEADREQ) && !reqs.some(u => /crew\.js/.test(u)), '2 the demo fetches the head files and runs without the crew');
  ok(d && d.tubes === 3 && d.lens && d.inScene && d.visible, '2 low tier: the head is there: three tubes, a lens on the head, in the scene, visible ' + JSON.stringify(d && { tubes: d.tubes, lens: d.lens, inScene: d.inScene, visible: d.visible }));
  ok(d && d.rigHead, '2 it is the rig\'s own head node that rides on the neck (no second head)'); ok(d && d.tris > 60 && d.tris <= 400, '2 the neck and lens are cheap: ' + (d && d.tris) + ' triangles (limit 400)');
  const hud = await p.evaluate(() => { const vis = id => { const e = document.getElementById(id); if (!e) return false; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 2 && r.height > 2; }; return { strip: vis('gd-strip'), hint: vis('gd-hint'), left: vis('gd-left'), cap: vis('head-cap') }; });
  ok(!hud.strip && !hud.hint && !hud.left && hud.cap, '2 the level HUD is hidden and the caption line shows ' + JSON.stringify(hud));
  /* watch one whole round of the script */
  const seen = {}, moods = {}; let hMin = 9, hMax = -9, yMin = 9, yMax = -9, topMax = -9, topMin = 9, pMin = 9, rollMax = 0, loops = 0; const t0 = Date.now();
  while ((Date.now() - t0) / 1000 < 420) { const s = await snap(p); if (s.cap) seen[s.cap[0]] = s.cap; moods[s.s.mood] = 1; hMin = Math.min(hMin, s.s.height); hMax = Math.max(hMax, s.s.height); yMin = Math.min(yMin, s.s.yaw); yMax = Math.max(yMax, s.s.yaw); pMin = Math.min(pMin, s.s.pitch); rollMax = Math.max(rollMax, Math.abs(s.s.roll)); topMax = Math.max(topMax, s.d.head[1] - s.b.y); topMin = Math.min(topMin, s.d.head[1] - s.b.y);
    loops = await p.evaluate(() => __head.loops()); if (loops >= 2 && 'abcdef'.split('').every(k => seen[k])) break; await sleep(700); }
  ok('abcdef'.split('').every(k => seen[k]), '2 the captions go through a to f: ' + Object.keys(seen).sort().join(' '));
  ok(['peer', 'scan', 'tap', 'droop', 'puzzled'].every(m => moods[m]), '2 the moods seen: ' + Object.keys(moods).join(', '));
  ok(hMax - hMin > .7, '2 the neck travels most of its length (height ' + hMin.toFixed(2) + ' to ' + hMax.toFixed(2) + ')'); ok(topMax - topMin > 1.0, '2 the drawn head goes up and down by ' + (topMax - topMin).toFixed(2) + ' m (the body there is about ' + (s0.b.k * .9).toFixed(2) + ' m tall)');
  ok(yMax > 1.0 && yMin < -1.0, '2 it looks to both sides (yaw ' + yMin.toFixed(2) + ' to ' + yMax.toFixed(2) + ')'); ok(pMin < -.5 && rollMax > .25, '2 it leans down and tilts (pitch ' + pMin.toFixed(2) + ', roll ' + rollMax.toFixed(2) + ')');
  /* a real tap on the ground, to one side of the robot */
  const pt = await p.evaluate(() => { const B = __head.body(), s = Math.sin(B.yaw), c = Math.cos(B.yaw), x = B.x - 2.2 * c + 1.2 * s, z = B.z + 2.2 * s + 1.2 * c; return __head.screenOf(x, __head.H(x, z), z); });
  const w = await tapAndWatch(p, pt.x, pt.y, 60);
  ok(w.g && w.mood === 'tap', '2 a tap on the ground is taken (mood ' + w.mood + ')'); ok(w.best && w.best.err < .12, '2 the head\'s yaw turns to the tapped point (off by ' + (w.best ? w.best.err.toFixed(3) : '?') + ' rad)'); ok(w.best && w.best.dot > .95, '2 and the drawn face points at it (cosine ' + (w.best ? w.best.dot.toFixed(3) : '?') + ')');
  const e1 = await p.evaluate(() => __head.errs()); ok(e1.length === 0, '2 no head error ' + JSON.stringify(e1.slice(0, 2))); ok(errs.length === 0, '2 zero console errors ' + errs.slice(0, 2).join(' | ')); await c.close();
}
if (want(3)) {
  const { p, c, errs } = await load('?game=gift&level=1&q=low&headv=1', { width: 700, height: 1000 });
  await p.waitForFunction(() => window.__head && __head.ready(), null, { timeout: 900000 });
  const s0 = await snap(p), d = s0.d;
  ok(d && d.tubes === 3 && d.lens && d.inScene && d.rigHead, '3 the plain link on the low tier: the roller has its head (three tubes, lens, in the scene) ' + JSON.stringify(d && { tubes: d.tubes, lens: d.lens, inScene: d.inScene, tris: d.tris }));
  ok(typeof s0.s.height === 'number' && s0.s.height >= 0 && s0.s.height <= 1, '3 the model runs (height ' + s0.s.height.toFixed(2) + ', mood ' + s0.s.mood + ')');
  { await sleep(4000); const sp = await snap(p), st = await p.evaluate(() => __li.campstart.rt().sim().robots[__head.body().ri].state); ok(st !== 'bay' || (sp.s.height < .03 && __roomOk(sp)), '3 parked in its bay the pole is right down (state ' + st + ', height ' + sp.s.height.toFixed(3) + ')'); }
  /* a tap on open ground: try a few screen points until one is ground well away from the robot and not straight ahead of it */
  let w = null; for (const [sx, sy] of [[350, 620], [200, 700], [520, 560], [350, 800]]) { const g = await p.evaluate(([x, y]) => { const g = __head.groundAt(x, y), B = __head.body(); if (!g) return null; const a = __head.MD.aim(__head.model(), B, g); return { d: Math.hypot(g.x - B.x, g.z - B.z), yaw: a.yaw }; }, [sx, sy]); if (!g || g.d < 3 || Math.abs(g.yaw) < .35) continue; w = await tapAndWatch(p, sx, sy, 90); w.want = g.yaw; if (w.mood === 'tap') break; }
  ok(w && w.mood === 'tap', '3 a tap on the ground is taken by the head (mood ' + (w && w.mood) + ')'); ok(w && w.best && w.best.err < .15, '3 the yaw turns toward the tapped point (wanted ' + (w ? w.want.toFixed(2) : '?') + ' rad from rest, off by ' + (w && w.best ? w.best.err.toFixed(3) : '?') + ')');
  ok(w && w.best && (w.best.far || w.best.dot > .9), '3 the drawn face points that way (cosine ' + (w && w.best ? w.best.dot.toFixed(3) : '?') + (w && w.best && w.best.far ? ', behind it: as far as the neck turns' : '') + ')');
  const r = await p.evaluate(() => ({ head: __head.errs(), grip: window.__grip ? __grip.errs() : null, crew: window.__crew ? __crew.errs() : null, peek: !!(window.__grip && __grip.peek), jumps: window.__grip ? __grip.jumps() : 0 }));
  ok(r.head.length === 0 && r.grip && r.grip.length === 0 && r.crew && r.crew.length === 0, '3 no error from the head, the grip or the crew ' + JSON.stringify(r)); ok(r.peek, '3 the grip layer gives the head its read-only look'); ok(errs.length === 0, '3 zero console errors ' + errs.slice(0, 2).join(' | ')); await c.close();
}
await browser.close();
console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ')'); process.exit(fails ? 1 : 0);
