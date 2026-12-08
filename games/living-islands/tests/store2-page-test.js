/* THE STONE STORE PART 1 page test (store2_build.js, ?game=gift&level=1&store=2). Headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/store2-page-test.js [only=1,2] [shots=1]   (slow: allow 30 minutes; one page test at a time, with nohup)
   1 the plain level link fetches no store2 file; &store=2 with &bench=1 does not load it; &store=1 does not load it either
   2 ?game=gift&level=1&store=2 at 698x890, touch, a sentinel in li.gift.day1 before load: blueprint text byte for byte; the panel ("Build the stone store (part 1)", "Look at the work", "Step n of N", piece count);
     the work area keeps 0.6 m from every scene object and the workbench; a real tap; work starts within 15 s; then run in small steps and at every small step: drawn installed pieces = installed();
     steps go 1..N in order; no piece jumps more than 6 cm; at the end: every piece in place, every installed piece within 5 mm of blueprint (+ the 20 mm footing rise), posts plumb (< 0.1 deg);
     brake on whenever the drive is stopped (and off while it runs); no sling released while a frame is off the dunnage and not held; a 50 mm trial lift with a pause before each frame lift;
     nothing passes through the crab's body; the saved game is the sentinel; zero page errors.
   shots=1 writes footings, pto_docked, frame_mid_tilt, frames_up to shots/store/s2/ (698x890). */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k)), SHOTS = process.argv.includes('shots=1');
const NOISE = /GL Driver|GPU stall|ReadPixels|Failed to load resource.*\.m4a|NotSupportedError|no supported source/;
const SENT = '{"sentinel":"store2-page-test","do":"not touch"}';
const BPTXT = fs.readFileSync(path.join(ROOT, 'atlas/blueprints/B_Stone_Store.json'), 'utf8');
const SHOTDIR = path.join(ROOT, 'shots/store/s2');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function ctx(sentinel) {
  const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
  if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  if (sentinel) await c.addInitScript(s => { try { if (localStorage.getItem('li.gift.day1') === null) localStorage.setItem('li.gift.day1', s); } catch (e) { } }, SENT);
  return c;
}
const RF = /store2_build\.js|store2_blueprint\.js/;
if (want(1)) {
  { const c = await ctx(false), p = await c.newPage(); p.setDefaultTimeout(900000); await p.goto('file://' + ROOT + '/islands_look.html?ui=0&q=high&seed=1122');
    await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
    const r = await p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r.hash === '8d962c0c' && r.tris === 88790, '1 the default look is unchanged: hash ' + r.hash + ', ' + r.tris + ' triangles'); await c.close(); }
  for (const [qs, what] of [['?game=gift&level=1&q=low', 'the plain level link'], ['?game=gift&level=1&store=2&bench=1', '&store=2 with &bench=1'], ['?game=gift&level=1&store=1', '&store=1']]) {
    const c = await ctx(false), p = await c.newPage(), reqs = [], errs = []; p.on('request', r => reqs.push(r.url())); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + ROOT + '/islands_look.html' + qs); await p.waitForTimeout(5000);
    ok(!reqs.some(u => RF.test(u)) && await p.evaluate(() => typeof window.__store2 === 'undefined'), '1 ' + what + ' loads no store2 file ' + errs.slice(0, 2).join('|')); await c.close(); }
}
if (want(2)) {
  const c = await ctx(true), p = await c.newPage(); p.setDefaultTimeout(1800000); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); });
  await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=2');
  await p.waitForFunction(() => window.__store2 && (__store2.failed() || (__store2.ready() && __store2.crab().ready)), null, { timeout: 1800000 });
  const a = await p.evaluate(() => { const r = id => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { w: b.width, h: b.height, r: b.right, b: b.bottom, x: b.x, show: getComputedStyle(e).display !== 'none' && b.width > 0, text: e.textContent }; };
    return { failed: __store2.failed(), errs: __store2.errs(), W: innerWidth, H: innerHeight, panel: r('sb-panel'), go: r('sb-go'), look: r('sb-look'), count: __store2.countLine(), bpText: window.LI_STORE2_BP_TEXT, key: localStorage.getItem('li.gift.day1'), n: __store2.nPieces() }; });
  ok(!a.failed, '2 the store page is ready (' + a.failed + ' ' + a.errs.join('|') + ')');
  ok(a.bpText === BPTXT, '2 the blueprint text on the page is atlas/blueprints/B_Stone_Store.json, byte for byte');
  ok(a.go.show && a.go.h >= 44 && /Build the stone store \(part 1\)/.test(a.go.text) && a.look.show && /Look at the work/.test(a.look.text) && a.panel.x >= 0 && a.panel.r <= a.W && a.panel.b <= a.H, '2 the panel: "' + a.go.text + '" / "' + a.look.text + '"');
  ok(new RegExp('Pieces 0 of ' + a.n + ' in place').test(a.count), '2 the count line: "' + a.count + '"');
  ok(a.key === SENT, '2 before the tap the saved game is untouched');
  const cl = await p.evaluate(() => { const c = __store2.clash(); return { n: c.n, bad: c.bad, minGap: c.minGap, benchGap: c.benchGap, site: __store2.site() }; });
  ok(cl.n > 20 && cl.bad.length === 0 && cl.minGap >= .6 && cl.benchGap >= .6, '2 nothing overlaps: the work area keeps ' + cl.minGap.toFixed(2) + ' m from the nearest of ' + cl.n + ' scene objects, ' + (cl.benchGap || 0).toFixed(2) + ' m from the workbench ' + cl.bad.slice(0, 4).join('; '));
  ok(cl.site.distBin < 30, '2 the store is near the stone bin site: ' + cl.site.distBin.toFixed(1) + ' m');
  ok(cl.site.plotFit && cl.site.info && cl.site.info.why.plot, '2 the work is centred on the island plan\'s stone store plot'); console.log('INFO plot ' + JSON.stringify(cl.site.plotFit) + (cl.site.plotFit && !cl.site.plotFit.fits ? ' - the measured work area is LARGER than the plot' : ''));
  await p.tap('#sb-go'); await p.waitForFunction(() => __store2.started(), null, { timeout: 60000 }); await p.evaluate(() => __store2.resetJump());
  await p.waitForFunction(() => __store2.tapInfo().moveAt, null, { timeout: 60000 });
  const ti = await p.evaluate(() => ({ t: __store2.tapInfo(), music: __store2.music() })); ok(ti.t.firstMoveMs < 15000, '2 work starts ' + Math.round(ti.t.firstMoveMs) + ' ms after the tap'); ok(ti.music, '2 the music player started on the tap');
  const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTDIR, { recursive: true }); await p.waitForTimeout(3000); await p.screenshot({ path: path.join(SHOTDIR, name + '.png') }); console.log('INFO picture ' + name); };
  const taken = new Set(); let seq = [], mism = 0, mWhat = '', fin = false, maxJump = 0, jWhat = '', panelBad = 0;
  for (let it = 0; it < 20000 && !fin; it++) {
    const r = await p.evaluate(() => { const o = { mism: 0 };
      for (let i = 0; i < 60 && !__store2.finished() && !__store2.failed(); i++) { __store2.step(1 / 30, 1); const di = __store2.drawnInstalled().slice().sort().join(), mi = __store2.installed().slice().sort().join(); if (di !== mi) { o.mism++; o.mWhat = di + ' / ' + mi; } }
      const u = __store2.uiText(); return Object.assign(o, { n: __store2.stepNo(), fin: __store2.finished(), failed: __store2.failed(), jump: __store2.jump(), say: u.say, count: u.count, fr: __store2.frames(), w: __store2.winch() }); });
    mism += r.mism; if (r.mWhat) mWhat = r.mWhat; if (r.jump.max > maxJump) { maxJump = r.jump.max; jWhat = r.jump.what + ' ' + (r.jump.at || ''); } await p.evaluate(() => __store2.resetJump());
    if (!seq.length || seq[seq.length - 1] !== r.n) seq.push(r.n);
    if (!r.fin && !(/Step \d+ of \d+/.test(r.say) && /Pieces \d+ of \d+/.test(r.count))) panelBad++;
    if (r.failed) { ok(false, '2 the crab stopped: ' + r.failed); break; }
    fin = r.fin;
    if (SHOTS) {
      if (r.n === 4 && !taken.has('footings') && (await p.evaluate(() => __store2.extra().screwsDriven)) >= 1) {   /* once the crab has gone over to the winch, clear of the footings */ taken.add('footings'); await p.evaluate(() => __store2.aim('footings', true)); await shot('footings'); }
      if (r.w.R && r.w.R.docked && r.n >= 4 && !taken.has('pto')) { taken.add('pto'); await p.evaluate(() => __store2.aim('winchR', true)); await shot('pto_docked'); }
      if (Math.abs(r.fr.R.ang) > 30 && Math.abs(r.fr.R.ang) < 60 && !taken.has('mid')) { taken.add('mid'); await p.evaluate(() => __store2.aim('frameR', true)); await shot('frame_mid_tilt'); }
    }
  }
  const want_ = Array.from({ length: await p.evaluate(() => __store2.nSteps()) }, (_, i) => i + 1).join(',');
  ok(fin, '2 the build finished');
  ok(seq.filter(x => x > 0).join(',') === want_, '2 the steps go in order: ' + seq.join(','));
  ok(panelBad === 0, '2 the panel showed "Step n of N" and the piece count throughout (' + panelBad + ' bad)');
  ok(mism === 0, '2 the drawn installed pieces were always exactly the installed set (' + mism + ' mismatches ' + mWhat.slice(0, 120) + ')');
  ok(maxJump <= .06, '2 nothing jumped more than 6 cm between small steps: ' + maxJump.toFixed(3) + ' m (' + jWhat + ')');
  const e = await p.evaluate(() => ({ d: __store2.drawn(), inst: __store2.installed(), n: __store2.nPieces(), r: __store2.rules(), fr: __store2.frames(), key: localStorage.getItem('li.gift.day1'), count: __store2.countLine() }));
  ok(e.inst.length === e.n, '2 every piece counted and in place: ' + e.inst.length + ' of ' + e.n + ' ("' + e.count + '")');
  let worst = 0, wid = '', plumb = 0, pid = ''; for (const id in e.d) { const o = e.d[id]; if (!o.centre) continue; const d = Math.hypot(o.centre[0] - o.want[0], o.centre[1] - o.want[1], o.centre[2] - o.want[2]); if (d > worst) { worst = d; wid = id; } if (o.tiltDeg !== undefined && o.tiltDeg > plumb) { plumb = o.tiltDeg; pid = id; } }
  ok(worst <= .005, '2 every piece within 5 mm of the blueprint (+20 mm footing rise): worst ' + (worst * 1000).toFixed(2) + ' mm (' + wid + ')');
  ok(plumb < .1, '2 the four posts are plumb: worst ' + plumb.toFixed(4) + ' deg (' + pid + ')');
  ok(e.fr.R.ang === 0 && e.fr.F.ang === 0 && e.r.guys === 4, '2 both frames up, four frame guys fixed');
  const x = await p.evaluate(() => __store2.extra());
  ok(x.reachBad === 0 && x.reachMax <= 2.0 + 1e-3, '2 the arm never reached past 2.0 m: longest ' + x.reachMax.toFixed(3) + ' m (' + x.reachWhat + ')');
  ok(x.heavyGrip.length === 0 && x.blocksDelivered === 4 && x.holdBack.length === 4 && x.drags.length === 4, '2 no block or post lifted by the grip: 4 blocks down the skid ' + JSON.stringify(x.holdBack.map(h => h.slopeDeg + 'deg/' + h.kgf + 'kgf')) + ', 4 posts dragged');
  ok(x.afCarried && x.afAt === 'F' && x.afState === 'erect' && x.backGuy && x.screwsPulled === 3, '2 the one A-frame moved to the front by the collector and stands guyed (5 guy lines), 3 anchors pulled and re-driven');
  ok(x.dockAims.length >= 6 && x.dockAims.every(a => a <= 15), '2 every dock: the crab reversed in, its backward vector (hopper to claws, measured from the model) points at the winch drive dock within 15 deg: ' + JSON.stringify(x.dockAims));
  ok(x.colThru === 0, '2 the crab never went through the collector (' + x.colThruWhat + ')');
  const E = x.ext; ok(E && isFinite(E.x1 - E.x0) && isFinite(E.y1 - E.y0) && E.x1 > E.x0 && E.y1 > E.y0, '2 the work area used was measured (reported, not capped; CAIRN aim was under about 8 x 9 m): ' + (E.x1 - E.x0).toFixed(2) + ' x ' + (E.y1 - E.y0).toFixed(2) + ' m (robots and build), low kit to ' + JSON.stringify(E.low && [E.low.x0, E.low.x1, E.low.y0, E.low.y1].map(v => +v.toFixed(2))));
  console.log('INFO extra ' + JSON.stringify({ reachMax: x.reachMax, momMax: x.momMax, holdBack: x.holdBack, drags: x.drags, ext: x.ext }));
  ok(e.r.brakeBad === 0 && e.r.brakeChecks > 1000, '2 brake on whenever the drive stopped (' + e.r.brakeChecks + ' checks, ' + e.r.brakeBad + ' bad ' + e.r.brakeWhat + ')');
  ok(e.r.slingBad === 0 && e.r.slingChecks > 100, '2 no sling released while a frame was off the dunnage and not held (' + e.r.slingChecks + ' checks, ' + e.r.slingBad + ' bad ' + e.r.slingWhat + ')');
  ok(e.r.trials.length === 2 && e.r.trials.every(t => t.mm >= 49 && t.mm <= 60 && t.paused >= 1 && t.anchorsMoved < .002), '2 a 50 mm trial lift and pause before each frame lift: ' + JSON.stringify(e.r.trials.map(t => [t.frame, t.mm])));
  ok(e.r.thru === 0 && e.r.thruChecks > 500, '2 nothing passed through the crab (' + e.r.thruChecks + ' checks, ' + e.r.thru + ' hits ' + e.r.thruWhat + ')');
  ok(e.r.readings.length === 4 && e.r.readings.every(x => Math.abs(x.top - .02) < .003), '2 the four block tops read level at +20 mm: ' + e.r.readings.map(x => x.top).join(','));
  ok(e.key === SENT, '2 the saved game is the sentinel, byte for byte');
  if (SHOTS) { await p.evaluate(() => __store2.aim('done', true)); await shot('frames_up'); }
  ok(errs.length === 0, '2 zero page errors ' + errs.slice(0, 3).join(' | '));
  await c.close();
}
await browser.close();
console.log((fails ? 'FAILED ' : 'ALL PASS ') + (n - fails) + '/' + n);
process.exit(fails ? 1 : 0);
