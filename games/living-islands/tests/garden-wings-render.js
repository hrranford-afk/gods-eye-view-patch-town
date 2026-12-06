/* THE COLLECTOR'S WING CASES AND TOOLBOX (garden_plot.js, owner 6 December): pictures and a real-time play-through, like a real device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/garden-wings-render.js play|close [out dir]      (software GL: "play" takes about 12 minutes, "close" about 6)
   The browser does not say it is driven (navigator.webdriver false), so the game saves and the page's own quality step may fire, as on the owner's iPad; 698x890, touch.
   play   an old saved game is made on the plain level link (robots never started); then the PLAIN garden link, "Plant this plot" TAPPED, nothing else touched, nothing run fast: the work is
          watched to its end in real time from the page's own camera, then "Next morning" is tapped once and that watering is watched too. Pictures at the first tool change. At the end:
          page errors, any text matching Not yet|Fit a|stalled|spares crate, the eight changes of hands, how near the arm came to a lifted case, and whether the player's save is unchanged.
   close  the same link at real speed; only the camera is moved (the game's own focus), close to the robot, for three tool changes seen from three sides. */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODE = process.argv[2] || 'play', OUT = path.resolve(process.argv[3] || path.join(ROOT, 'shots/garden/w2')); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-blink-features=AutomationControlled', '--no-sandbox'] });
const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true }); await c.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const errs = [], NOISE = /GL Driver|GPU stall|ReadPixels/;
async function open(qs, garden) { const p = await c.newPage(); p.setDefaultTimeout(1500000); p.on('pageerror', e => errs.push('page: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + ROOT + '/islands_look.html' + qs); await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && __li.campstart && __li.campstart.rt(), null, { polling: 500 });
  if (garden) await p.waitForFunction(() => window.__garden && (__garden.ready() || __garden.failed()), null, { polling: 500 }); return p; }
const state = p => p.evaluate(() => { const G = __garden.model(), j = G.job, t = G.tasks[0], b = G.bot; return { phase: G.phase, task: t ? t.k + (t.op ? ':' + t.op : '') + (t.k === 'tool' ? ':' + t.tool : '') : null, ph: j ? j.ph : null, pt: j ? j.pt || 0 : 0, open: G.doors.open, here: !!(b && b.here), lane: !!(b && b.onLane), tool: __garden.M.toolOf(G), say: __garden.say(), mode: __garden.mode(), t: G.t }; });
const until = async (p, f, ms) => { const t0 = Date.now(); for (;;) { const s = await state(p); if (f(s)) return s; if (Date.now() - t0 > (ms || 1500000)) throw new Error('timed out waiting; last state ' + JSON.stringify(s)); await p.waitForTimeout(40); } };
const shot = async (p, name) => { const s = await state(p); await p.screenshot({ path: path.join(OUT, name + '.png') }); console.log('PICTURE ' + name + '.png   ' + (s.task || s.phase) + ' ' + (s.ph || '') + ' cases ' + s.open.toFixed(2) + ' wrist ' + (s.tool || 'empty') + '   "' + s.say + '"'); };
const visText = p => p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.offsetParent !== null && e.textContent.trim()).map(e => e.textContent.trim()).join(' ~ '));
/* one tool change, six pictures */
async function change(p, tag, want) {
  await until(p, s => s.task && /^tool/.test(s.task) && s.ph === 'park' && s.pt > 1.2); await shot(p, tag + '1-cases-shut');
  await until(p, s => s.open >= .42); await shot(p, tag + '2-half-open');
  await until(p, s => s.open >= 1); await p.waitForTimeout(250); await shot(p, tag + '3-open-toolbox');
  await until(p, s => (s.ph === 'stow' || s.ph === 'take') && s.pt > 1.25); await shot(p, tag + '4-arm-reaches-in');
  if (want === 'both') { await until(p, s => s.ph === 'take' && s.pt > 1.5); await shot(p, tag + '4b-arm-reaches-for-the-next'); }
  await until(p, s => s.ph === 'clear' && s.pt > .7); await shot(p, tag + '5-tool-lifted-out');
  await until(p, s => s.ph === 'close' && s.open < .62); await shot(p, tag + '6-tool-on-wrist-cases-closing');
  await until(p, s => s.open <= 0); await p.waitForTimeout(300); await shot(p, tag + '7-cases-shut-again');
}

if (MODE === 'play') {
  let p = await open('?game=gift&level=1'); await p.waitForTimeout(3000);
  const old = await p.evaluate(() => { __giftUi.state().robots = [true, false, false]; __gift.save(); return localStorage.getItem('li.gift.day1'); }); await p.close();
  console.log('a saved game is in the browser: li.gift.day1, ' + (old || '').length + ' bytes, robots [true,false,false]: ' + /"robots":\[true,false,false\]/.test(old || ''));
  p = await open('?game=gift&level=1&garden=1', true); const BAD = /Not yet[^~]*|Fit a[^~]*|stalled[^~]*|spares crate[^~]*/gi, bad = []; let texts = 0;
  const watch = setInterval(async () => { try { const m = (await visText(p)).match(BAD); texts++; if (m) bad.push(m.join(' | ')); } catch (e) { /* page busy */ } }, 1500);
  await until(p, s => s.mode === 'plant'); await p.waitForTimeout(5000); await shot(p, 'play-0-before-the-tap'); const t0 = Date.now(); await p.locator('#gp-go').tap(); console.log('TAPPED "Plant this plot"');
  await change(p, 'play-', 'take'); const tA = Date.now();
  await until(p, s => s.task === 'pass:till' ); await p.waitForTimeout(4000); await shot(p, 'play-8-tilling-cases-shut');
  await until(p, s => s.phase === 'tending' && !s.task && s.mode === 'morning'); const tB = Date.now(); await shot(p, 'play-9-first-work-done');
  console.log('first work done ' + ((tB - t0) / 1000).toFixed(0) + ' s of real time after the tap (' + (await state(p)).t.toFixed(0) + ' s of work in the model)');
  await p.locator('#gp-go').tap(); console.log('TAPPED "Next morning"'); await until(p, s => s.task && /^tool/.test(s.task) && s.open >= 1); await shot(p, 'play-10-morning-cases-open');
  await until(p, s => s.phase === 'tending' && !s.task && s.mode === 'morning'); await shot(p, 'play-11-morning-watered'); clearInterval(watch);
  const end = await p.evaluate(() => { const w = __garden.wings(true), G = __garden.model(); return { save: localStorage.getItem('li.gift.day1'), swaps: w.swaps, seat: w.boomMax || {}, boom: w.boom, arm: w.smallArm, seen: w.seen, blades: w.blades, k: w.k, min: w.min, hits: w.hits, hidden: Object.keys(w.hidden).map(k => k + ' ' + w.hidden[k].out + '/' + w.hidden[k].n).join(', '), scale: w.scale, tier: __garden.tier(), errs: __garden.errs(), late: G.log.filter(e => e.type === 'reach_late').length, seeds: __garden.seedLine(), water: __garden.waterLine(), audit: __garden.audit(), box: __garden.toolbox(), doors: G.doors.open }; });
  console.log('changes of hands: ' + end.swaps.map(x => (x.from || '-') + '>' + (x.to || '-') + ' cases ' + x.open + ' wrist ' + x.dist + ' m from the cradle').join('; '));
  console.log('the nearest the arm came to a lifted case: ' + JSON.stringify(end.min) + '; corners of a case inside another part: ' + JSON.stringify(end.hits) + '; hidden when shut (out/corners): ' + end.hidden + '; tools at ' + end.scale + ' of their size');
  const one = end.arm && end.arm.drawn === false && end.seat.n > 100 && end.seat.foot < .01 && end.seat.rest < .01 && end.boom.rest !== null && end.boom.rest < .01 && end.seen.lining + end.seen.tool + end.seen.tray + end.seen.smallArm === 0 && end.blades.every(x => x >= 1);
  console.log('one arm, on its mount (body drawn at ' + end.k + '): small arm drawn: ' + end.arm.drawn + '; over ' + end.seat.n + ' frames the boom\'s foot was never more than ' + end.seat.foot + ' m from its post, folded never more than ' + end.seat.rest + ' m from its rest (now ' + end.boom.rest + '); seen through the shut cases: ' + JSON.stringify(end.seen) + '; patch and tape slabs left out: ' + end.blades.join(' and '));
  console.log('quality steps by the page itself: ' + (end.tier.join(', ') || 'none') + '; late reaches: ' + end.late + '; tools in the box at the end: ' + end.box.join(', ') + '; cases ' + end.doors);
  console.log(end.seeds + ' ' + end.water + ' audit: ' + (end.audit.join('; ') || 'adds up'));
  console.log('text matching Not yet|Fit a|stalled|spares crate seen in ' + texts + ' looks at the screen: ' + (bad.length ? [...new Set(bad)].join(' | ') : 'none'));
  console.log('page errors: ' + (errs.concat(end.errs).join(' | ') || 'none'));
  console.log('the player\'s save li.gift.day1 byte-identical before and after: ' + (end.save === old) + ' (' + (old || '').length + ' and ' + (end.save || '').length + ' bytes)');
  const good = one && !errs.length && !end.errs.length && !bad.length && end.save === old && end.swaps.length === 10 && end.swaps.every(x => x.open === 1 && x.dist < .06) && !end.late; console.log(good ? 'PLAY-THROUGH GOOD' : 'PLAY-THROUGH NOT GOOD'); await browser.close(); process.exit(good ? 0 : 1);
} else if (MODE === 'two') {
  /* the owner's two angles (his iPad, 6 December): from above, front-left, while it waters; side-on while it rests. At both quality levels. Developer start; the work is run on by the page's own steps between pictures. */
  const p = await open('?game=gift&level=1&garden=1&gardennew=1', true); await until(p, s => s.mode === 'plant'); await p.waitForTimeout(3000); await p.locator('#gp-go').tap(); await until(p, s => s.here);
  const run = f => p.evaluate(a => __garden.runTo(new Function('G', 'return ' + a), 3000), f), bot = () => p.evaluate(() => { const b = __garden.bot(); return { x: b.x, z: b.z, yaw: b.yaw }; });
  const cam = async (d, th, ph) => { let off = [0, 0]; const b = await bot(); for (let it = 0; it < 4; it++) { await p.evaluate(a => __gift.focus(a[0].x + a[4][0], a[0].z + a[4][1], a[1], a[0].yaw + a[2], a[3]), [b, d, th, ph, off]); await p.waitForTimeout(it ? 2200 : 4000);
      off = await p.evaluate(a => { const P = (x, z) => __garden.project(x, z, 1.1), q = a[0], o = a[1], c0 = P(q.x, q.z), ax = P(q.x + 1, q.z), az = P(q.x, q.z + 1), A = ax.x - c0.x, B = az.x - c0.x, Cc = ax.y - c0.y, D = az.y - c0.y, ex = 349 - c0.x, ey = 350 - c0.y, det = A * D - B * Cc; if (Math.abs(det) < 1e-6) return o; return [o[0] - (ex * D - B * ey) / det, o[1] - (A * ey - Cc * ex) / det]; }, [b, off]); } };
  const V = JSON.parse(process.env.VIEWS || '[[10,0.55,1.05],[9.5,1.5708,0.5]]'), seat = async tag => { const w = await p.evaluate(() => { const w = __garden.wings(true); return { boom: w.boom, seen: w.seen, arm: w.smallArm, k: w.k, blades: w.blades }; }); console.log(tag + ': body drawn at ' + w.k + '; boom foot ' + w.boom.foot + ' m from its post' + (w.boom.rest !== null ? ', folded boom ' + w.boom.rest + ' m from its rest' : '') + '; small arm drawn: ' + w.arm.drawn + '; patch and tape slabs left out: ' + w.blades.join(' and ') + '; seen through the shut cases: ' + JSON.stringify(w.seen)); };
  const watering = async tag => { await run('G.tasks[0] && G.tasks[0].op === "water" && G.bot.spraying && G.job && G.job.k >= 1'); await p.waitForTimeout(1500); await cam(V[0][0], V[0][1], V[0][2]); await until(p, s => s.task === 'pass:water'); await shot(p, tag + '-watering-from-above-front-left'); await seat(tag + ' watering'); };
  const resting = async tag => { await run('G.phase === "tending" && !G.tasks[0]'); await p.waitForTimeout(5000); await cam(V[1][0], V[1][1], V[1][2]); await shot(p, tag + '-resting-side-on'); await cam(V[0][0], V[0][1], V[0][2]); await shot(p, tag + '-resting-from-above-front-left'); await seat(tag + ' resting'); };
  await p.evaluate(() => __li.setQuality('high')); await p.waitForFunction(() => { const w = __garden.wings(); return w && w.k > 2; }, null, { polling: 500 }); await p.waitForTimeout(4000);   /* (a browser that does not say it is driven starts at low quality here, as the iPad may) */
  await watering('high'); await resting('high');
  await p.evaluate(() => __li.setQuality('low')); await p.waitForFunction(() => { const w = __garden.wings(); return w && w.k < 2; }, null, { polling: 500 }); await p.waitForTimeout(5000); await resting('low');
  await p.locator('#gp-go').tap(); await watering('low');
  await until(p, s => s.task && /^tool/.test(s.task) && s.open >= 1 && (s.ph === 'stow') && s.pt > 1.2, 600000); await shot(p, 'low-toolbox-open-arm-reaching');
  console.log('page errors: ' + (errs.concat(await p.evaluate(() => __garden.errs())).join(' | ') || 'none')); await browser.close();
} else {
  const p = await open('?game=gift&level=1&garden=1&gardennew=1', true); await until(p, s => s.mode === 'plant'); await p.waitForTimeout(3000); await p.locator('#gp-go').tap();
  await until(p, s => s.here); const pl = await p.evaluate(() => { const G = __garden.model(), M = __garden.M; return { yaw: G.plot.yaw, a: M.at(G.plot, M.C.LANE[0] + .6, 0), b: M.at(G.plot, M.cellS(0), 0) }; });
  /* the game's own camera is turned to a point of the lane (where the robot will stand for the change), and nudged until that point is in the middle of the free screen */
  const cam = async (pt, d, th, ph) => { let off = [0, 0]; for (let it = 0; it < 4; it++) { await p.evaluate(a => __gift.focus(a[0].x + a[4][0], a[0].z + a[4][1], a[1], a[2], a[3]), [pt, d, th, ph, off]); await p.waitForTimeout(it ? 2200 : 4000);
      off = await p.evaluate(a => { const P = (x, z) => __garden.project(x, z, 1.1), q = a[0], o = a[1], c0 = P(q.x, q.z), ax = P(q.x + 1, q.z), az = P(q.x, q.z + 1), A = ax.x - c0.x, B = az.x - c0.x, Cc = ax.y - c0.y, D = az.y - c0.y, ex = 349 - c0.x, ey = 350 - c0.y, det = A * D - B * Cc; if (Math.abs(det) < 1e-6) return o; return [o[0] - (ex * D - B * ey) / det, o[1] - (A * ey - Cc * ex) / det]; }, [pt, off]); } };
  const V = JSON.parse(process.env.VIEWS || '[[9.5,-0.6,0.6],[9.5,0.7,0.6],[10,1.5708,0.55]]'), yaw = pl.yaw;
  await cam(pl.a, V[0][0], yaw + Math.PI + V[0][1], V[0][2]); await change(p, 'close-rear-', 'take');
  await cam(pl.b, V[1][0], yaw + V[1][1], V[1][2]); await change(p, 'close-front-', 'both');
  await cam(pl.b, V[2][0], yaw + V[2][1], V[2][2]); await change(p, 'close-side-', 'both');
  console.log('page errors: ' + (errs.concat(await p.evaluate(() => __garden.errs())).join(' | ') || 'none')); await browser.close();
}
