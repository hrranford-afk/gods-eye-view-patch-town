/* G1 plank chain, one continuous STEPPED CAPTURE session (software GL, not real time).
   Uses capture/capture.js (its exports: frameName, mp4Args, BANNER, SWIFTSHADER_ARGS, stepBanner...) and the same stepping method as its
   captureShot(): playwright fake clock installed after load, then clock.fastForward(step) per frame so the page's OWN loop runs.
   Why a separate driver: capture.js opens a fresh page per shot, but the chain is one running game (water -> ... -> lining), so it has to be
   one page. Nothing is added to the game page. Every non-loop action is logged in log.json with its kind.
   Run: NODE_PATH=$(npm root -g) node capture/chain_footage/run_chain.js --out DIR [--size 1024x768] [--only N]
*/
const fs = require('fs'), path = require('path'), cp = require('child_process'), net = require('net');
const cap = require('../capture.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('out', '/tmp/chain_out')), SIZE = arg('size', '1024x768').split('x').map(Number), ONLY = arg('only', '') ;
const ROOT = path.resolve(__dirname, '..', '..');
const URLQ = arg('urlq', 'islands_look.html?game=gift&device=ipad&custody=1&polish=1&gfx=1&dev=1');
const STEP_MS = 250;   /* game seconds per clock tick: the cap of capture.js's clock mode (0.25 s) */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

const log = { harness: 'run_chain.js on capture/capture.js', banner: cap.BANNER, url: URLQ, size: SIZE.join('x'), stepMs: STEP_MS, glArgs: cap.SWIFTSHADER_ARGS, started: new Date().toISOString(), actions: [], stages: [], errors: [] };
let frameNo = 0;
const framesDir = path.join(OUT, 'frames'); fs.mkdirSync(framesDir, { recursive: true });
const saveLog = () => fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(log, null, 1));

(async () => {
  const { chromium } = require('playwright');
  const port = await freePort();
  const server = cp.spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  await sleep(1500);
  const browser = await chromium.launch({ args: cap.SWIFTSHADER_ARGS });
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1 });
  if (fs.existsSync('/tmp/three.js')) await ctx.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(900000);
  p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text()) && log.errors.length < 40) log.errors.push(m.text()); });
  p.on('pageerror', e => { if (log.errors.length < 40) log.errors.push('pageerror ' + e.message); });
  await p.goto('http://127.0.0.1:' + port + '/' + URLQ);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2);
  await p.waitForFunction(() => window.__gift && window.__gift.spots());
  await p.waitForFunction(() => window.__li.campstart && window.__li.campstart.rt().ready(), null, { timeout: 60000 }).catch(() => { });
  await p.waitForTimeout(3500);
  await p.evaluate(() => { try { window.__gift.phys().advance(0.1); } catch (e) { } });   /* same as capture.js's page open */
  await ctx.clock.install(); await p.clock.pauseAt(new Date(Date.now() + 5000)); for (let i = 0; i < 40; i++) await p.clock.fastForward(100);   /* warm-up ticks, not captured (the first run's frame 1 was a blank grey) */

  const act = async (kind, what, fn, arg) => { const r = await p.evaluate(fn, arg); log.actions.push({ frame: frameNo, kind, what, result: r === undefined ? null : r }); console.log('ACTION [' + kind + '] ' + what + ' -> ' + JSON.stringify(r)); return r; };
  const state = () => p.evaluate(() => {
    const out = {}; try { const c = __custody.state(); out.place = c.place; out.carry = !!c.carry; out.errs = c.errs.length; out.probs = c.probs.length; } catch (e) { out.cerr = String(e); }
    try { const b = __boat.state(); out.boat = { mode: b.mode, x: +b.b.x.toFixed(1), z: +b.b.z.toFixed(1), at: b.b.at, load: b.b.load }; } catch (e) { }
    try { const m = __custody.plankPos(); out.plank = { x: +m.x.toFixed(2), y: +m.y.toFixed(2), z: +m.z.toFixed(2), vis: m.visible, parent: m.parent }; } catch (e) { }
    try { const j = __custody.job(); out.job = j && { phase: j.phase, stuck: j.stuck }; } catch (e) { }
    try { const r = __li.campstart.rt().sim().robots[0]; out.robot0 = { x: +r.x.toFixed(1), z: +r.z.toFixed(1) }; } catch (e) { }
    try { const b = __gift.phys().state().ph.b; out.build = b && { id: b.id, stage: b.stage, placed: b.placed, hand: b.hand }; } catch (e) { }
    try { out.stock = __gift.state().stock; } catch (e) { }
    return out;
  });
  const cam = { tx: 0, tz: 0, dist: 14, theta: .6, phi: .5, init: false };
  const setCam = async (c) => p.evaluate(c => { __li.setView(c); try { __gift.focus(c.tx, c.tz, c.dist, c.theta, c.phi); } catch (e) { } }, c);
  /* run n captured frames; each = `stride` clock ticks of 0.25 s; the camera follows target() with smoothing; stop early when until() is true */
  async function run(stage, n, stride, target, view, until, every) {
    const st = { stage, startFrame: frameNo + 1, stride, gameSecondsPerFrame: stride * STEP_MS / 1000, speed: +(stride * STEP_MS / 1000 * 12).toFixed(2) + 'x at 12 fps', samples: [] };
    log.stages.push(st); let hit = false;
    for (let i = 0; i < n; i++) {
      const tg = await target();
      if (tg && Number.isFinite(tg.x) && Number.isFinite(tg.z)) { if (!cam.init) { cam.tx = tg.x; cam.tz = tg.z; cam.init = true; } const k = .6; cam.tx += (tg.x - cam.tx) * k; cam.tz += (tg.z - cam.tz) * k; }
      Object.assign(cam, view(i, n)); cam.phi = Math.max(cam.phi, .85); cam.dist = Math.max(cam.dist, 13);   /* high and wide: the plank is a thin board, a low close camera lost it in the first run */ await setCam({ tx: cam.tx, tz: cam.tz, dist: cam.dist, theta: cam.theta, phi: cam.phi });
      for (let s = 0; s < stride; s++) await p.clock.fastForward(STEP_MS);
      frameNo++; await p.screenshot({ path: path.join(framesDir, cap.frameName(frameNo)) });
      if (i % (every || 6) === 0 || i === n - 1) { const s = await state(); s.frame = frameNo; st.samples.push(s); if (i % 24 === 0) console.log('  ' + stage + ' f' + frameNo + ' ' + JSON.stringify(s).slice(0, 260)); }
      if (until && await until()) { hit = true; frameNo > 0 && st.samples.push(Object.assign(await state(), { frame: frameNo, note: 'until() met' })); break; }
    }
    st.endFrame = frameNo; st.conditionMet = hit; saveLog(); return hit;
  }
  const plankT = () => p.evaluate(() => { const m = __custody.plankPos(); if (Number.isFinite(m.x) && Number.isFinite(m.z)) return { x: m.x, z: m.z }; const b = __boat.state().b; return { x: b.x, z: b.z }; });   /* while aboard the mesh world position can be NaN: follow the boat then */
  const boatT = () => p.evaluate(() => { const b = __boat.state().b; return { x: b.x, z: b.z }; });
  const robotT = () => p.evaluate(() => { const r = __li.campstart.rt().sim().robots[0]; return { x: r.x, z: r.z }; });
  const place = () => p.evaluate(() => __custody.state().place);

  /* ---- 1. water: the marked plank floats; set the clock to daylight (the arrival starts at 05:00) ---- */
  await act('setup', '__gift.setHour(8): daylight (the game arrival is 05:00)', () => { __gift.setHour(8); return 8; });
  await run('01-water', 30, 1, plankT, i => ({ dist: 15 - i * .08, theta: .5 + i * .02, phi: .45 }), null, 6);

  /* ---- 2. water -> tender: board the boat (the Row button), tap the water at the plank; the boat's own autopilot rows ---- */
  await act('state', 'boat mode at start (no press needed if already driving: a press while driving means Dock)', () => { const m = __boat.state().mode; if (m === 'idle') { __boat.press(); } return { was: m, now: __boat.state().mode }; });
  let tries = 0;
  const chase = async () => { const r = await p.evaluate(() => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); if (!f) return null; return { ok: __boat.goTo(f.x, f.z, false), x: f.x, z: f.z }; }); if (tries++ < 3) log.actions.push({ frame: frameNo, kind: 'tap', what: '__boat.goTo(plank x,z): a tap on the water (the page re-tap equivalent), the boat autopilot rows', result: r }); };
  await chase();
  let loaded = false;
  for (let blk = 0; blk < 14 && !loaded; blk++) {
    loaded = await run('02-row-to-plank', 14, 2, boatT, i => ({ dist: 20, theta: .9 + blk * .05 + i * .01, phi: .5 }), async () => (await place()) === 'tender', 7);
    if (!loaded) await chase();
  }
  log.stages[log.stages.length - 1].note = 'loop of 14-frame blocks, re-tapping the plank position each block (the plank drifts)';
  if (loaded) await run('03-on-tender', 16, 1, boatT, i => ({ dist: 11, theta: 1 + i * .03, phi: .4 }), null, 8);

  /* ---- 3. tender -> dock: tap the water at the beach berth, press Dock when slow and near, press Unload ---- */
  await act('tap', '__boat.goTo(beach berth): tap on the water at the beach landing', () => { const l = __boat.landings().find(l => l.id === 'beach'); window.__berth = l.berth; return __boat.goTo(l.berth.x, l.berth.z, false); });
  let docked = false;
  for (let blk = 0; blk < 16 && !docked; blk++) {
    await run('04-row-to-beach', 12, 3, boatT, i => ({ dist: 26, theta: 1.2 + blk * .03, phi: .6 }), null, 6);
    const r = await p.evaluate(() => { const bt = window.__berth, bs = __boat.state().b, d = Math.hypot(bs.x - bt.x, bs.z - bt.z), ln = d < 3.2 ? 'beach' : 'far'; const b = ln === 'beach' ? __boat.dockHere() : false; return { dockHere: b, landNow: ln, dist: +d.toFixed(1), at: __boat.state().b.at, mode: __boat.state().mode }; });
    if (r.dockHere) { log.actions.push({ frame: frameNo, kind: 'button', what: '__boat.dockHere(): the Dock button (only called when the boat is at the beach landing; works when near and slow)', result: r }); docked = true; }
  }
  if (docked) {
    await run('05-docking', 16, 1, boatT, i => ({ dist: 16, theta: 1.3, phi: .5 }), async () => (await p.evaluate(() => __boat.state().mode)) === 'docked', 4);
    await run('05b-dock-card', 6, 1, boatT, i => ({ dist: 14, theta: 1.3, phi: .5 }), null, 3);
    await act('button', '__boat.unload(): the Unload button on the dock card; __gift.closeCard()', () => { __boat.unload(); __gift.closeCard(); return { place: __custody.state().place, refusal: __custody.state().refusal, landing: __boat.state().b.at }; });
    await run('06-plank-on-dock', 24, 1, plankT, i => ({ dist: 9, theta: .9 + i * .02, phi: .45 }), null, 6);

    /* ---- 4. dock -> yard bay: the Carry it up button, then the robots/people walk it (stock counts it only at the bench) ---- */
    await act('button', '__custody.startCarryUp(true): the "Carry it up" card button handler (custody_bridge.js line 258)', () => { __custody.startCarryUp(true); return { place: __custody.state().place, carry: !!__custody.state().carry }; });
    const inBay = async () => (await place()) === 'yard_bay';
    await run('07-carry-up-beach', 220, 4, plankT, i => ({ dist: 16, theta: .9 + i * .004, phi: .5 }), inBay, 10);
    await run('08-in-yard-bay', 20, 1, plankT, i => ({ dist: 8, theta: 1.2 + i * .02, phi: .45 }), null, 5);

    /* ---- 5. lining stage: THE ONE SHORTCUT. the cistern is jumped to stage 3 (lining) with forceBuild, as tests/custody-page-test.js does ---- */
    await act('shortcut', '__gift.phys().forceBuild("cistern",3) + placed[2]=0, hand=[]: jumps the cistern to the lining stage (same setup as the page test); NOT how the game gets there', () => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; return { stage: b.stage }; });
    await run('09-robot-reserves', 200, 4, robotT, i => ({ dist: 14, theta: .8, phi: .55 }), async () => { const j = await p.evaluate(() => __custody.job()); return !!(j && j.phase === 'unfold'); }, 8);
    const phasesSeen = [];
    const onPhase = async () => { const j = await p.evaluate(() => __custody.job()); if (j && phasesSeen[phasesSeen.length - 1] !== j.phase) { phasesSeen.push(j.phase); log.actions.push({ frame: frameNo, kind: 'game', what: 'job phase now ' + j.phase, result: null }); } return false; };
    await run('10-arm-unfold-align', 60, 1, plankT, i => ({ dist: 7, theta: .6 + i * .01, phi: .45 }), async () => { await onPhase(); const j = await p.evaluate(() => __custody.job()); return !!(j && j.phase === 'carry'); }, 4);
    await run('11-grip-and-carry', 160, 2, plankT, i => ({ dist: 11, theta: .8 + i * .004, phi: .5 }), async () => { await onPhase(); const j = await p.evaluate(() => __custody.job()); return (await place()).startsWith('site:') || (await place()).startsWith('installed'); }, 8);
    await run('12-set-on-bracket', 50, 1, plankT, i => ({ dist: 8, theta: 1 + i * .01, phi: .5 }), async () => { await onPhase(); const j = await p.evaluate(() => __custody.job()); return !!(j && j.phase === 'return'); }, 5);
    await run('13-arm-return', 60, 1, plankT, i => ({ dist: 9, theta: 1.1, phi: .5 }), async () => (await p.evaluate(() => !__custody.job())) && (await place()).startsWith('site:'), 5);
    await act('button', '__gift.phys().startAct("site", true): the held press on the cistern site that fastens the placed plank', () => { __gift.phys().startAct('site', true); return null; });
    await run('14-install-press', 60, 1, plankT, i => ({ dist: 9, theta: 1.1 + i * .01, phi: .5 }), async () => (await place()).startsWith('installed'), 4);
    await run('15-installed-hold', 24, 1, plankT, i => ({ dist: 12, theta: 1.2 + i * .02, phi: .55 }), null, 6);
    log.phasesSeen = phasesSeen;
  }
  log.final = await state(); log.finished = new Date().toISOString(); log.totalFrames = frameNo; saveLog();
  await browser.close(); server.kill(); process.exit(0);
})().catch(e => { log.fatal = String(e && e.stack || e); try { saveLog(); } catch (x) { } console.error(e); process.exit(1); });
