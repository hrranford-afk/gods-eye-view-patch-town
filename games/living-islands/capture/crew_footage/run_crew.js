/* THE CREW (&crew=1), one continuous STEPPED CAPTURE session (software GL, not real time). Same method as capture/chain_footage/run_chain.js:
   capture.js exports (frameName, mp4Args, BANNER, SWIFTSHADER_ARGS), playwright fake clock installed after load, clock.fastForward(step) per frame so the page's OWN loop runs.
   REAL MOTION: everything the robots do (walk, pick, carry, set down, charge) is the game's own tick moving the camp sim robots; the crew model is stepped by that tick.
   HANDLE CALLS (the only ones, each written on the frames and in log.json): __crew.start() (the start the owner's page gives with &crew=1 after load), the camera (__gift.focus), and the card button 'Choose what to build'.
   Run: NODE_PATH=$(npm root -g) node capture/crew_footage/run_crew.js --out DIR [--size 800x520] [--stride 6] [--frames 300] [--crewn N] */
const fs = require('fs'), path = require('path'), cp = require('child_process'), net = require('net');
const cap = require('../capture.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('out', '/tmp/crew_out')), SIZE = arg('size', '800x520').split('x').map(Number), STRIDE = +arg('stride', 6), NF = +arg('frames', 300), CREWN = arg('crewn', '');
const ROOT = path.resolve(__dirname, '..', '..'), STEP_MS = 250;
const URLQ = 'islands_look.html?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0&dev=0&weather=fair&crew=1' + (CREWN ? '&crewn=' + CREWN : '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
const log = { harness: 'run_crew.js on capture/capture.js', banner: cap.BANNER, url: URLQ, size: SIZE.join('x'), stepMs: STEP_MS, stride: STRIDE, gameSecondsPerFrame: STRIDE * STEP_MS / 1000, glArgs: cap.SWIFTSHADER_ARGS, started: new Date().toISOString(), actions: [], samples: [], errors: [] };
const framesDir = path.join(OUT, 'frames'); fs.mkdirSync(framesDir, { recursive: true });
const saveLog = () => fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(log, null, 1));
(async () => {
  const { chromium } = require('playwright');
  const port = await freePort();
  const server = cp.spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' }); await sleep(1500);
  const browser = await chromium.launch({ args: cap.SWIFTSHADER_ARGS });
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1 });
  if (fs.existsSync('/tmp/three.js')) await ctx.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(900000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver|GPU stall|ReadPixels/.test(m.text()) && log.errors.length < 40) log.errors.push(m.text()); });
  p.on('pageerror', e => { if (log.errors.length < 40) log.errors.push('pageerror ' + e.message); });
  await p.goto('http://127.0.0.1:' + port + '/' + URLQ);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2);
  await p.waitForFunction(() => window.__gift && window.__gift.spots());
  await p.waitForFunction(() => window.__li.campstart && window.__li.campstart.rt().ready(), null, { timeout: 60000 }).catch(() => { });
  await p.waitForTimeout(3000);
  await ctx.clock.install(); await p.clock.pauseAt(new Date(Date.now() + 5000)); for (let i = 0; i < 40; i++) await p.clock.fastForward(100);
  const act = async (kind, what, fn, a) => { const r = await p.evaluate(fn, a); log.actions.push({ frame: fr, kind, what, result: r === undefined ? null : r }); console.log('ACTION [' + kind + '] ' + what, JSON.stringify(r).slice(0, 200)); return r; };
  let fr = 0;
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'capcap'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,.72);color:#fff;font:600 13px/1.35 system-ui,sans-serif;padding:6px 10px;white-space:pre-line;pointer-events:none'; document.body.appendChild(d); });
  const caption = (t) => p.evaluate(t => { document.getElementById('capcap').textContent = t; }, t);
  await act('handle', '__gift.setHour(10): daylight (the game arrival is 05:00 and the crew shelters at night); same call run_chain.js uses', () => { __gift.setHour(10); return 10; });
  const started = await act('handle', 'sim robot charge := .9 (handle: the game holds unstarted robots at .3 and charging to .8 takes minutes), then __crew.start(): starts the clearing job (the page layer\'s own start; the robots then run it by the game\'s tick)', () => { __li.campstart.rt().sim().robots.forEach(r => { r.charge = .9; }); __crew.start(); return { started: __crew.started(), why: __crew.why() }; });
  if (!started.started) { log.fatal = 'crew did not start: ' + started.why; saveLog(); console.error(log.fatal); process.exit(1); }
  const geo = await p.evaluate(() => { const pl = __crew.plan(), pts = pl.junk.map(j => [j.x, j.z]).concat(Object.values(pl.heaps).map(h => [h.x, h.z]), pl.intake.map(s => [s.x, s.z])); const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length; const r = Math.max.apply(null, pts.map(q => Math.hypot(q[0] - cx, q[1] - cz))); return { cx, cz, r, n: pl.junk.length }; });
  log.geo = geo; console.log('geo', JSON.stringify(geo));
  const info = () => p.evaluate(() => { const c = __crew, sim = __li.campstart.rt().sim(), st = __gift.state().stock; return { paused: !!c.model().paused, errs: c.errs().slice(0, 3), wx: (() => { try { const li = __li.clock ? __li.clock : null; return JSON.stringify({ gs: Object.keys(__gift.state()).slice(0, 14), clk: window.__li.campstart.rt().sim().env, hrs: (__li.clockRT || __li.clock || {}).hours ? (__li.clockRT || __li.clock).hours() : null }); } catch (e) { return String(e); } })(), line: c.line(), t: +c.model().t.toFixed(1), done: c.model().done, robots: sim.robots.map(r => [r.state, +r.x.toFixed(1), +r.z.toFixed(1)]), roles: c.model().robots.map(r => r.role + ':' + r.state), team: c.model().teams.filter(t => !t.done).length, stock: { planks: st.planks, rope: st.rope, glass: st.glass, metal: st.metal } }; });
  let last = null, cardAt = 0;
  for (let i = 0; i < NF; i++) {
    const phase = i / NF, d = +arg('dist', 17);
    const rc = await p.evaluate(() => { const rs = __li.campstart.rt().sim().robots; return { x: rs.reduce((a, r) => a + r.x, 0) / rs.length, z: rs.reduce((a, r) => a + r.z, 0) / rs.length }; });
    if (!geo.fx) { geo.fx = rc.x; geo.fz = rc.z; } geo.fx += (rc.x - geo.fx) * .15; geo.fz += (rc.z - geo.fz) * .15;   /* the camera follows the middle of the three robots, smoothed */
    await p.evaluate(g => { __li.setView({ tx: g.cx, tz: g.cz, dist: g.d, theta: g.th, phi: .95 }); try { __gift.focus(g.cx, g.cz, g.d, g.th, .95); } catch (e) { } }, { cx: geo.fx, cz: geo.fz, d, th: .55 + phase * .5 });
    for (let s = 0; s < STRIDE; s++) await p.clock.fastForward(STEP_MS);
    last = await info();
    await caption('REAL MOTION: the game\'s own loop moves the camp robots (stepped capture, ' + (STRIDE * STEP_MS / 1000) + ' s of game time per frame, not real time)\n' + last.line + '   |   ' + last.roles.join('  ') + '   |   pairs carrying: ' + last.team + '   |   game stock P' + last.stock.planks + ' R' + last.stock.rope + ' G' + last.stock.glass + ' M' + last.stock.metal + '   (handle call: only start())');
    fr++; await p.screenshot({ path: path.join(framesDir, cap.frameName(fr)) });
    if (i % 10 === 0) { log.samples.push(Object.assign({ frame: fr }, last)); console.log('f' + fr, last.line, last.robots.map(r => r[0]).join(','), last.paused, last.wx, JSON.stringify(last.errs), last.t); }
    if (last.done) { cardAt = cardAt || fr; if (fr - cardAt >= 8) break; }
  }
  if (last.done) {
    await act('handle', 'clicking the card button "Choose what to build" (__gift.clickBtn): the player\'s tap; opens the game\'s own build card', () => __gift.clickBtn('Choose what to build'));
    await p.clock.fastForward(500); await caption('HANDLE CALL: the "Choose what to build" button tapped by script (the game\'s own build card opens). The player decides what to build.'); for (let k = 0; k < 8; k++) { await p.clock.fastForward(STEP_MS); fr++; await p.screenshot({ path: path.join(framesDir, cap.frameName(fr)) }); }
  }
  log.final = await info(); log.totalFrames = fr; log.finished = new Date().toISOString(); saveLog();
  const a = cap.mp4Args({ pattern: path.join(framesDir, 'frame_%05d.png'), fps: 12, out: path.join(OUT, 'crew.mp4'), comment: 'STEPPED CAPTURE, not real time; real motion = the game loop moving camp robots; handle calls: start(), clickBtn' });
  console.log(JSON.stringify(a).slice(0, 300));
  const r = cp.spawnSync('ffmpeg', a, { stdio: 'inherit' }); console.log('ffmpeg', r.status);
  await browser.close(); server.kill(); process.exit(0);
})().catch(e => { log.fatal = String(e && e.stack || e); try { saveLog(); } catch (x) { } console.error(e); process.exit(1); });
