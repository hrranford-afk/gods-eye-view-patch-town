/* THE FIRST GARDEN PLOT (garden_plot.js, garden/garden_model.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/garden-page-test.js [only=1,2,3,4,5]      (slow: allow 15 minutes; one page test at a time)
   1 the plain level link (?game=gift&level=1&q=low): nothing of the garden is fetched, nothing of it is on the page
   2 ?game=gift&level=1&garden=1 at 698x890 (an iPad held upright), a fresh browser with touch: the crew is working and no first-day text is on the screen; a plot is suggested with
     stakes and string, in view above the panel; ONE button, big enough, is TAPPED; the collector is called off the crew with the tank on its chassis socket and does the five steps
     in order; soil is drawn where the tiller has passed and darkens with the water; seed and water add up at every sample; the quality is forced to low in the middle of the work and
     back to high: plot, soil, tank, tools and counts survive on the new robot node; then "Next morning" is TAPPED four times: the plants grow through their stages without a jump
   3 save and reload: the page is reloaded after sowing, and again when all is done: the same plot comes back, no seed is doubled, the work goes on to the same end
   4 &gardentank=10: the tank runs empty in the middle of the watering: the flow stops, it is said in plain words, nothing sprays
   5 like a real device (navigator.webdriver false, so the game saves): an OLD SAVED GAME with robots never started is made on the plain level link; then the plain garden link in the
     same browser, the real button tapped, real time: a fresh day, the crew works, the robot comes; no text says "Not yet", "Fit a", "stalled" or "spares crate"; the player's save
     (li.gift.day1) is byte for byte unchanged
   THE WING CASES AND THE TOOLBOX (owner, 6 December), in parts 2 and 5: the four tools lie under the two shut wing cases, every corner of them hidden (a ray straight up from each corner
     meets the case); the cases turn on a hinge at the front, by the head (the corner that moves least is at the front, the one that moves most is at the rear and goes up and outward);
     through the whole swing no corner of a case is inside the head, the lamp, the hopper, the tank, the boom's foot or the other case; the cases are fully lifted at every change of
     tool, and the wrist is at that tool's cradle (no tool on the wrist without the reach); they are shut whenever the robot drives or works a row; they are drawn again after a quality change
   zero console errors in every part */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const NOISE = /GL Driver|GPU stall|ReadPixels/, f1 = v => (+v).toFixed(1);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function ctx() { const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true }); if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' })); return c; }
async function open(c, qs, garden) {
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && __li.campstart && __li.campstart.rt() && __li.campstart.rt().sim().robots.every((r, i) => __li.campstart.rt().node(i)), null, { timeout: 900000 });
  if (garden) await p.waitForFunction(() => window.__garden && (__garden.ready() || __garden.failed()), null, { timeout: 900000 });
  return { p, errs, reqs };
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
/* everything a check reads, in one call */
const snap = p => p.evaluate(() => { const R = __garden, s = R.seeds(), w = R.water(); const vis = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.offsetParent !== null && e.textContent.trim()).map(e => e.textContent.trim()).join(' ~ ');
  return { phase: R.phase(), say: R.say(), seedLine: R.seedLine(), waterLine: R.waterLine(), s, w, audit: R.audit(), prog: R.progress(), bot: R.bot(), tank: R.tank(), arm: R.arm(), soil: R.soil(), plants: R.plants(), stakes: R.stakes(), spray: R.spray(), mode: R.mode(), errs: R.errs(), tier: R.tier(), t: R.model().t, clock: R.model().clock, doors: R.M.doors(R.model()), box: R.toolbox(), ph: R.model().job ? R.model().job.ph : null, late: R.model().log.filter(e => e.type === 'reach_late').length,
    sum: w.tank + w.soil + w.spilt + w.drunk + w.dried, badText: (vis.match(/Fit a[^~]*|stalled[^~]*|spares crate[^~]*/gi) || []).join(' | '), faults: __li.campstart.rt().sim().robots.map(r => r.kind + (r.fault ? '!' : '')).join() }; });
const kept = s => s.sum === s.w.filled && s.s.corn.all === 8 && s.s.flower.all === 8 && s.audit.length === 0;
const runTo = (p, cond, max) => p.evaluate(a => __garden.runTo(new Function('G', 'return ' + a[0]), a[1]), [cond, max || 600]);
const btn = p => p.evaluate(() => { const r = id => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom, show: getComputedStyle(e).display !== 'none' && b.width > 0, fs: parseFloat(getComputedStyle(e).fontSize), text: e.textContent }; }; return { panel: r('gp-panel'), go: r('gp-go'), look: r('gp-look'), clear: r('gp-clear'), say: r('gp-say'), seed: r('gp-seed'), W: innerWidth, H: innerHeight }; });
const settle = async p => { await p.waitForFunction(() => { const l = __garden.lookInfo(); return l.autoDone && !l.fixing; }, null, { timeout: 900000, polling: 300 }); await frames(p, 12); };

if (want(1)) { const c = await ctx(), { p, errs, reqs } = await open(c, '?game=gift&level=1&q=low');
  const r = await p.evaluate(() => ({ g: typeof window.LI_GARDEN, api: typeof window.__garden, model: typeof window.LI_GARDEN_MODEL, road: typeof window.LI_ROAD, dev: typeof window.LI_DEVSTART, panel: !!document.getElementById('gp-panel'), key: localStorage.getItem('li.gift.garden1.v1') }));
  const RF = /garden_plot\.js|garden_model\.js|dev_start\.js|\/road\.js|road_model\.js|lay_model\.js/; ok(!reqs.some(u => RF.test(u)), '1 the plain level link fetches no garden file ' + reqs.filter(u => RF.test(u)).map(u => u.split('/').pop()).join(' '));
  ok(r.g === 'undefined' && r.api === 'undefined' && r.model === 'undefined' && r.road === 'undefined' && r.dev === 'undefined' && !r.panel && r.key === null && errs.length === 0, '1 nothing of the garden is on the plain page, no errors ' + errs.join(' | ')); await c.close(); }

if (want(2)) { const c = await ctx(), { p, errs } = await open(c, '?game=gift&level=1&garden=1', true);
  await settle(p); const s0 = await snap(p), ui = await btn(p), a = await p.evaluate(() => { const g = __garden, pl = g.plot(); return { failed: g.failed(), restored: g.restored(), corners: pl.corners.map(q => g.project(q.x, q.z, .3)), find: g.findInfo(), dev: LI_DEVSTART.info(), hint: (() => { const h = document.getElementById('gd-hint'); return h ? getComputedStyle(h).display : 'none'; })(), camp: __li.world.camp(), centre: pl.centre, taps: g.taps() }; });
  ok(s0.phase === 'suggested' && !a.failed && !a.restored && /suggested/.test(s0.say), '2 a fresh visit: a plot is suggested and said: "' + s0.say + '"');
  ok(s0.faults === 'family,roller,crab' && a.dev.mended >= 1 && a.hint === 'none' && !s0.badText, '2 the crew is working on arrival (' + s0.faults + '), the first-day hint is not shown, no text sends the player elsewhere ' + s0.badText);
  ok(Math.hypot(a.centre.x - a.camp.x, a.centre.z - a.camp.z) < 40 && a.find.tall > 10, '2 the plot is ' + f1(Math.hypot(a.centre.x - a.camp.x, a.centre.z - a.camp.z)) + ' m from the camp fire, clear of ' + a.find.tall + ' standing things read from the scene');
  ok(s0.stakes.corners && a.corners.every(q => q.front && q.x > 15 && q.x < ui.W - 15 && q.y > 70 && q.y < ui.panel.y - 5), '2 the four corner stakes are on the screen above the panel (' + a.corners.map(q => Math.round(q.x) + ',' + Math.round(q.y)).join(' ') + ')');
  ok(ui.panel.x >= 0 && ui.panel.r <= ui.W && ui.panel.b <= ui.H && ui.go.show && ui.go.h >= 44 && ui.go.w >= 200 && ui.look.h >= 44 && !ui.clear.show && ui.say.fs >= 15 && ui.seed.fs >= 14 && ui.go.text === 'Plant this plot', '2 the panel is on the upright screen; "' + ui.go.text + '" is ' + Math.round(ui.go.w) + 'x' + Math.round(ui.go.h) + ' px, the words ' + ui.say.fs + ' px');
  ok(kept(s0) && s0.s.corn.box === 8 && s0.w.tank === 120000 && /corn 8 in the box/.test(s0.seedLine) && /tank 120 L/.test(s0.waterLine), '2 before the tap: "' + s0.seedLine + '" "' + s0.waterLine + '"');
  /* THE ONE TAP */
  await p.locator('#gp-go').tap(); await frames(p, 3); const s1 = await snap(p), ui1 = await btn(p);
  ok(s1.phase === 'working' && a.taps === 0 && !ui1.go.show && ui1.look.show && s1.tank === null || (s1.phase === 'working' && !ui1.go.show), '2 one tap on the button starts the work; the button is gone while the robot works');
  await p.waitForFunction(() => __garden.bot() && __garden.bot().here, null, { timeout: 900000, polling: 500 }); await frames(p, 3); const s2 = await snap(p);
  ok(s2.bot.here && s2.bot.sim.state === 'task' && s2.tank && s2.tank.underRobot && s2.tank.inScene, '2 the collector is given over by the crew; the tank is drawn on its own node');
  /* the five steps, sampled; the counts must add up at every sample */
  const order = [], bad = []; let samples = 0, downWrong = 0, maxDark = 0, sprayed = 0, hoseSeen = 0, openWrong = 0;
  const wings = full => p.evaluate(f => __garden.wings(f), !!full), zero = o => Object.keys(o).every(k => o[k] === 0), hiddenAll = w => w.hidden && Object.keys(w.hidden).every(k => w.hidden[k].out === 0 && w.hidden[k].n > 100);
  const sample = async () => { const s = await snap(p); samples++; if (!kept(s)) bad.push(s.bot.st + ':' + s.audit.join(';') + ' sum ' + s.sum); if (order[order.length - 1] !== s.bot.st) order.push(s.bot.st); if (s.bot.toolDown && !(s.bot.st === 'till' || s.bot.st === 'mark')) downWrong++; if (s.doors.open > 0 && s.bot.st !== 'tool') openWrong++; maxDark = Math.max(maxDark, s.soil.dark); if (s.spray > 0) sprayed++; if (s.arm && s.arm.hose >= 10) hoseSeen++; return s; };
  /* the wing cases and the toolbox: shut, the tools are inside and hidden */
  await runTo(p, 'G.bot.onLane && G.tasks[0].k === "tool" && G.job && G.job.ph === "park" && G.job.pt > 1'); await frames(p, 3); const scl = await sample(), w0 = await wings(true), mo = w0.motion;
  ok(w0.sides === 2 && w0.liners === 2 && w0.toolbox && scl.doors.shut && w0.t.join() === '0,0' && scl.box.length === 4 && scl.arm.tool.length === 0 && scl.bot.tool === null, '2 wings: both wing cases are shut on the collector; all four tools are in the toolbox, none on the wrist');
  const armShown = () => p.evaluate(() => { let n = 0; __garden.node().traverse(m => { if (m.isMesh && /^(arm_|finger_)/.test(m.name)) { let v = true; for (let q = m; q; q = q.parent) if (!q.visible) v = false; if (v) n++; } }); return n; });
  const seenOk = w => w.seen && w.seen.lines > 3000 && w.seen.lining === 0 && w.seen.tool === 0 && w.seen.tray === 0 && w.seen.smallArm === 0, seenTxt = w => w.seen ? w.seen.lines + ' lines of sight from above and from the sides to the shut cases: lining first on ' + w.seen.lining + ', a tool ' + w.seen.tool + ', the tray ' + w.seen.tray + ', the small arm ' + w.seen.smallArm : 'not measured';
  ok(seenOk(w0), '2 wings: seen from outside, nothing shows through a shut case (' + seenTxt(w0) + ')');
  ok(w0.blades.every(x => x >= 1), '2 wings: the model\'s repair patch and tape strip (thin slabs half sunk in the dome, one edge standing out of the solar cells like a blade) are not drawn on the garden\'s cases: left out ' + w0.blades.join(' and '));
  ok(w0.smallArm && w0.smallArm.drawn === false && await armShown() === 0, '2 one arm: the model\'s own small arm and claw are not drawn in the garden (parts of it drawn: ' + await armShown() + '); the striped boom is the arm');
  ok(w0.boom && w0.boom.foot < .01 && zero({ a: w0.hits.post, b: w0.hits.rest, c: w0.hits.saddle }), '2 the boom stands on its post: its foot is ' + (w0.boom && w0.boom.foot) + ' m from the top of the post; no corner of a case goes into the post or the rest through the swing (nearest ' + w0.gaps.post + ' and ' + w0.gaps.saddle + ' m)');
  ok(hiddenAll(w0), '2 wings: shut, every corner of the four tools and of the tray is under a case (' + Object.keys(w0.hidden).map(k => k + ' ' + w0.hidden[k].out + ' of ' + w0.hidden[k].n + ' out' + (w0.hidden[k].out ? ' at ' + w0.hidden[k].at.map(q => q.join(',')).join('; ') : '')).join(', ') + ')');
  ok(mo.still[2] > .2 && Math.abs(mo.still[2] - mo.headAt[2]) < .15 && mo.stillMoved < .12 && mo.hinge[2] > mo.front - .02 && mo.most[2] < -.3 && mo.rise > .9 && mo.outward > .15 && mo.outward < mo.rise / 2 && mo.angle > 50 && mo.angle < 70 && Math.abs(mo.axis[0]) > .9,
    '2 wings: the hinge is at the front by the head (the corner that moves least, ' + mo.stillMoved + ' m, is at z ' + mo.still[2] + '; the head at z ' + mo.headAt[2] + '); the rear corner (z ' + mo.most[2] + ') swings ' + mo.rise + ' m up and ' + mo.outward + ' m outward: one turn of ' + mo.angle + ' degrees about an axis across the robot');
  ok(zero(w0.hits) && w0.gaps.deck > -.004 && w0.gaps.other > .05 && w0.gaps.tank > .02, '2 wings: through the whole swing no corner of a case is inside the head, lamp, hopper, tank, boom foot or the other case (nearest, m: ' + Object.keys(w0.gaps).map(k => k + ' ' + w0.gaps[k]).join(', ') + ')');
  await runTo(p, 'G.job && G.job.ph === "open" && G.doors.open >= .5'); await frames(p, 2); const sh = await sample(), wh = await wings();
  ok(sh.ph === 'open' && wh.t[0] > .3 && wh.t[0] < 1 && wh.t[1] <= wh.t[0] && sh.box.length === 4 && sh.arm.tool.length === 0 && /wing cases lift from the front/.test(sh.say), '2 wings: half lifted (' + wh.t.join(' and ') + ' of the way), the tools still in the toolbox, nothing on the wrist: "' + sh.say + '"');
  await runTo(p, 'G.tasks[0] && G.tasks[0].op === "mark" && G.job && G.job.k >= 3'); await frames(p, 3); const sm = await sample();
  ok(sm.bot.tool === 'stake_reel' && sm.arm.tool.join() === 'stake_reel' && sm.box.indexOf('stake_reel') < 0 && sm.box.length === 3 && sm.doors.shut && sm.stakes.rows && sm.prog.marked >= 2, '2 step 1: the stake reel is on the wrist (gone from the toolbox, the cases shut again), a stake stands and string is paid out (' + sm.stakes.key + ')');
  await runTo(p, 'G.tasks[0] && G.tasks[0].op === "till" && G.job && G.job.k >= 3'); await frames(p, 3); const st = await sample();
  ok(st.bot.tool === 'soil_tiller' && st.bot.toolDown && st.soil.tilled >= 2 && st.soil.tilled < 12 && st.soil.inScene && st.prog.marked === 12 && st.arm.fold < .2 && st.arm.shown, '2 step 2: the tiller is down in the soil; ' + st.soil.tilled + ' places are drawn as tilled soil');
  /* the quality drops in the middle of the work (a device does this by itself): a new scene, new robot nodes */
  const before = await snap(p); await p.evaluate(() => __li.setQuality('low')); await frames(p, 6); await p.evaluate(() => { __garden.step(1 / 30, 30); }); await frames(p, 4); const low = await snap(p);
  ok(low.tier.some(t => /new node/.test(t)) && low.tier.some(t => /tank drawn again/.test(t)) && low.tier.some(t => /wings drawn again/.test(t)) && low.tank.underRobot && low.tank.inScene && low.soil.inScene && low.stakes.corners && low.stakes.rows && low.arm.inScene && low.bot.node.inScene, '2 quality forced to low: a new robot node; the tank is drawn again on it; soil, stakes and arm are in the new scene (' + low.tier.join(', ') + ')');
  ok(low.phase === 'working' && kept(low) && low.prog.marked === 12 && low.prog.tilled >= before.prog.tilled && low.bot.here && low.bot.sim.state === 'task' && !low.badText && /^family,roller/.test(low.faults), '2 the model is untouched: the work goes on, the counts add up, the crew still works (' + low.faults + ') ' + low.badText);
  { const wl = await wings(true); ok(seenOk(wl) && wl.blades.every(x => x >= 1) && wl.smallArm.drawn === false && await armShown() === 0 && wl.boom.foot < .01 && wl.hits.post === 0 && wl.hits.saddle === 0, '2 at low quality: nothing shows through a shut case (' + seenTxt(wl) + '); the small arm is not drawn; the boom\'s foot is ' + wl.boom.foot + ' m from its post'); ok(wl.sides === 2 && wl.liners === 2 && zero(wl.hits) && hiddenAll(wl) && wl.scale < 1 && low.box.length === 3, '2 wings at low quality: hinges, linings and toolbox are on the new, smaller robot; the three tools in the box are hidden under the shut cases (tools drawn at ' + wl.scale + ' of their size); no corner of a case inside another part'); }
  await runTo(p, 'G.tasks[0] && G.tasks[0].op === "sow" && G.job && G.job.k >= 3'); await frames(p, 3); const sw = await sample();
  ok(sw.bot.tool === 'seed_drill' && sw.s.corn.ground >= 2 && sw.s.corn.box === 2 && sw.s.corn.drill + sw.s.corn.ground === 6 && sw.tank.boxSeeds.corn === 2 && sw.tank.boxSeeds.flower === 8 && sw.plants.stages.filter(x => x === 0).length === sw.s.corn.ground, '2 step 3: ' + sw.s.corn.ground + ' corn seeds lie in the row, ' + sw.s.corn.drill + ' in the drill, 2 drawn in the box: "' + sw.seedLine + '"');
  await p.evaluate(() => __li.setQuality('high')); await frames(p, 6); await p.evaluate(() => { __garden.step(1 / 30, 30); }); await frames(p, 4); const hi = await snap(p);
  ok(kept(hi) && hi.tank.underRobot && hi.tank.inScene && hi.soil.inScene && hi.phase === 'working', '2 quality back to high: the same again, nothing lost');
  await runTo(p, 'G.tasks[0] && G.tasks[0].op === "water" && G.job && G.job.k >= 2 && G.bot.spraying'); let sv = null; for (let k = 0; k < 40; k++) { await frames(p, 1); sv = await snap(p); if (sv.spray > 0 && sv.bot.spraying) break; } await sample();
  ok(sv.bot.tool === 'spray_head' && sv.prog.hose && sv.arm.hose >= 10 && sv.spray > 0 && sv.bot.spraying && sv.w.tank < 120000 && sv.w.soil > 3000, '2 steps 4 and 5: the hose is connected (drawn in ' + sv.arm.hose + ' lengths), water sprays: "' + sv.waterLine + '"');
  ok(sv.soil.dark > 0.1 && sv.soil.wet >= 2 && sv.soil.wet < 12, '2 the soil darkens under the spray: ' + sv.soil.wet + ' places wet, mean darkness ' + sv.soil.dark);
  await runTo(p, 'G.phase === "tending" && !G.tasks.length'); await frames(p, 4); const sd = await sample(), ui2 = await btn(p);
  ok(sd.phase === 'tending' && sd.prog.sown === 12 && sd.prog.wet === 12 && sd.s.corn.ground === 6 && sd.s.flower.ground === 6 && sd.s.corn.box === 2 && sd.s.flower.box === 2 && sd.w.spilt === 0 && sd.soil.dark > .9, '2 the first work is done after ' + f1(sd.t) + ' s of work: 6 and 6 sown, 2 and 2 in the box, all twelve places dark with water');
  { const we = await wings(true), sq = we.swaps.map(x => (x.from || '-') + '>' + (x.to || '-')).join(' ');
    ok(sq === '->stake_reel stake_reel>- ->soil_tiller soil_tiller>- ->seed_drill seed_drill>- ->spray_head spray_head>-' && we.swaps.every(x => x.open === 1 && x.dist !== null && x.dist < .06) && sd.late === 0, '2 wings: eight changes of hands (' + sq + '); at each the cases were fully lifted and the wrist was at that tool\'s cradle (farthest ' + Math.max(...we.swaps.map(x => x.dist)) + ' m); no reach was late');
    { await p.waitForTimeout(2500); await frames(p, 3); const wr = await wings(true), bm = wr.boomMax || {};
      ok(wr.boom && wr.boom.fold === 1 && wr.boom.rest !== null && wr.boom.rest < .01 && wr.boom.foot < .01 && bm.n > 100 && bm.foot < .01 && bm.rest < .01 && seenOk(wr) && await armShown() === 0, '2 the boom at rest lies on its rest (' + (wr.boom && wr.boom.rest) + ' m) and stands on its post (' + (wr.boom && wr.boom.foot) + ' m); over ' + bm.n + ' frames of the whole work, rests, reaches and toolbox changes the foot was never more than ' + bm.foot + ' m from the post, the folded boom never more than ' + bm.rest + ' m from its rest (the mount was made ' + wr.mountN + ' times, for a body drawn at ' + wr.kyz.join(' and ') + '); ' + seenTxt(wr)); }
    ok(sd.box.length === 4 && sd.bot.tool === null && sd.doors.shut && sd.arm.tool.length === 0 && hiddenAll(we) && openWrong === 0, '2 wings: at the end all four tools are back in the toolbox, hidden, the cases shut; they were never open while the robot drove or worked a row');
    ok(we.min && we.min.arm > 0 && we.min.tool > 0, '2 wings: while the cases were off their seats the arm came no nearer to them than ' + (we.min && we.min.arm) + ' m (' + (we.min && we.min.armAt) + '), the tool on the wrist ' + (we.min && we.min.tool) + ' m (' + (we.min && we.min.toolAt) + ')'); }
  ok(bad.length === 0 && downWrong === 0 && order.join() === 'tool,mark,till,sow,water,rest', '2 seed and water added up at all ' + samples + ' samples; the order was ' + order.join(' ') + ' ' + bad.join(' | '));
  ok(ui2.go.show && ui2.go.text === 'Next morning' && ui2.go.h >= 44 && ui2.go.w >= 150 && !ui2.clear.show && sd.spray === 0 && !sd.prog.valve, '2 the tap is shut and one button is offered: "' + ui2.go.text + '" ' + Math.round(ui2.go.w) + 'x' + Math.round(ui2.go.h) + ' px');
  /* four mornings, each by a TAP on the real button */
  const stages = [], sc = []; let jump = 0;
  for (let d = 1; d <= 4; d++) { await p.locator('#gp-go').tap(); await frames(p, 2); const n0 = await snap(p); if (d === 1) ok(/night passes/.test(n0.say) && n0.mode === null, '2 morning 1: tapped; "' + n0.say + '"; no button while the night passes');
    for (let k = 0; k < 400; k++) { const r = await p.evaluate(() => { const G = __garden.model(); let d = 0; for (let i = 0; i < 15 && G.ff; i++) { const g0 = G.rows[0].cells[0].g; __garden.step(1 / 30, 1); d = Math.max(d, G.rows[0].cells[0].g - g0); } return { ff: !!G.ff, d }; }); jump = Math.max(jump, r.d); if (!r.ff) break; }
    await frames(p, 3); const m = await snap(p); if (!kept(m)) bad.push('morning ' + d); await runTo(p, 'G.phase === "tending" && !G.tasks.length && !G.ff', 300); await frames(p, 6); const e = await snap(p); if (!kept(e)) bad.push('watered ' + d); stages.push(e.plants.stages[0] + '/' + e.plants.stages[6]); sc.push(e.plants.drawn);
    if (d === 1) ok(m.prog.day === 1 && m.prog.tasks > 0 && /Tending: its wing cases lift/.test(m.say) && e.w.tank < m.w.tank && e.box.length === 4 && e.doors.shut, '2 morning 1: it is day 2, the collector takes the spray head out again ("' + m.say + '"), waters the dried rows and puts it back'); }
  const end = await snap(p), ui3 = await btn(p);
  ok(stages.join() === '1/1,2/2,3/3,4/4' && sc.join() === '12,12,12,12', '2 four taps: sprout, seedling, young, grown; twelve plants drawn at each (' + stages.join(' ') + ')');
  ok(jump > 0 && jump < .3 && bad.length === 0, '2 while the night runs a plant grows at most ' + jump.toFixed(2) + ' h in one step of a thirtieth of a second (no jump); the counts add up after every night');
  ok(end.prog.grown && /are grown/.test(end.say) && end.w.drunk > 40000 && end.w.dried > 5000 && kept(end) && ui3.clear.show && ui3.clear.h >= 44, '2 at the end: "' + end.say + '" "' + end.waterLine + '"');
  ok(end.errs.length === 0 && errs.length === 0, '2 no errors ' + end.errs.concat(errs).join(' | ')); await c.close(); }

if (want(3)) { const c = await ctx(); let { p, errs } = await open(c, '?game=gift&level=1&garden=1', true); await settle(p);
  await p.locator('#gp-go').tap(); await p.waitForFunction(() => __garden.bot() && __garden.bot().here, null, { timeout: 900000, polling: 500 });
  await runTo(p, 'G.tasks[0] && G.tasks[0].op === "sow" && G.tasks[0].row === 1 && G.job && G.job.k >= 3'); await p.evaluate(() => __garden.save()); const a = await snap(p), plotA = await p.evaluate(() => __garden.plot()); await p.close();
  ({ p, errs } = await open(c, '?game=gift&level=1&garden=1', true)); await frames(p, 4); const b = await snap(p), plotB = await p.evaluate(() => Object.assign({ restored: __garden.restored() }, __garden.plot()));
  ok(plotB.restored && Math.abs(plotB.x - plotA.x) < 1e-9 && Math.abs(plotB.z - plotA.z) < 1e-9 && b.phase === 'working', '3 reloaded in the middle of sowing the flower row: the same plot comes back, still being worked');
  ok(JSON.stringify(b.s) === JSON.stringify(a.s) && b.w.tank === a.w.tank && kept(b) && b.s.corn.ground === 6 && b.s.flower.ground === a.s.flower.ground && b.s.flower.ground >= 3, '3 no seed is doubled by the reload: "' + b.seedLine + '" (before: "' + a.seedLine + '")');
  ok(b.soil.tilled === 12 && b.plants.stages.filter(x => x === 0).length === 6 + a.s.flower.ground && b.stakes.rows && b.stakes.corners, '3 the tilled soil, the row stakes and the ' + (6 + a.s.flower.ground) + ' sown seeds are drawn again');
  await p.waitForFunction(() => __garden.bot() && __garden.bot().here, null, { timeout: 900000, polling: 500 }); await runTo(p, 'G.phase === "tending" && !G.tasks.length'); await frames(p, 3); const e = await snap(p);
  ok(e.s.corn.ground === 6 && e.s.flower.ground === 6 && e.s.corn.box === 2 && e.s.flower.box === 2 && e.s.corn.all === 8 && e.prog.wet === 12 && kept(e), '3 the collector comes back and finishes: 6 and 6 sown, 2 and 2 in the box (8 of each in all, not more), all watered');
  await p.evaluate(() => __garden.save()); await p.close();
  ({ p, errs } = await open(c, '?game=gift&level=1&garden=1', true)); await frames(p, 4); const g = await snap(p), ui = await btn(p);
  ok(g.phase === 'tending' && JSON.stringify(g.s) === JSON.stringify(e.s) && g.w.tank === e.w.tank && kept(g) && g.prog.sown === 12, '3 reloaded after sowing and watering: the plot is as it was left, the seed count unchanged');
  await p.waitForFunction(() => __garden.mode() === 'morning', null, { timeout: 900000, polling: 500 }); const ui2 = await btn(p); ok(ui2.go.show && ui2.go.text === 'Next morning', '3 and "Next morning" is offered again once the collector is back at the plot');
  ok(errs.length === 0 && g.errs.length === 0, '3 no errors ' + errs.concat(g.errs).join(' | '));
  /* &gardennew=1 forgets the saved plot */
  await p.close(); ({ p, errs } = await open(c, '?game=gift&level=1&garden=1&gardennew=1', true)); const nw = await snap(p); ok(nw.phase === 'suggested' && nw.s.corn.box === 8, '3 &gardennew=1 starts a fresh plot'); await c.close(); }

if (want(4)) { const c = await ctx(), { p, errs } = await open(c, '?game=gift&level=1&garden=1&gardennew=1&gardentank=10', true); await settle(p);
  await p.locator('#gp-go').tap(); await p.waitForFunction(() => __garden.bot() && __garden.bot().here, null, { timeout: 900000, polling: 500 });
  await runTo(p, 'G.water.tank === 0'); await frames(p, 3); await p.evaluate(() => __garden.step(1 / 30, 20)); await frames(p, 3); const s = await snap(p);
  ok(s.w.tank === 0 && s.w.filled === 10000 && kept(s) && s.spray === 0 && !s.bot.spraying && !s.prog.valve, '4 a 10 litre tank is empty in the middle of the watering: the flow stops, nothing sprays, the tap is shut: "' + s.waterLine + '"');
  await runTo(p, 'G.phase === "tending" && !G.tasks.length'); await frames(p, 4); const e = await snap(p);
  ok(/tank is empty: no water flows/.test(e.say) && e.prog.wet === 5 && e.soil.wet === 5 && e.prog.sown === 12 && kept(e), '4 it is said in plain words: "' + e.say + '"; five places are dark, seven stay dry');
  ok(e.tank.gauge < .01 && errs.length === 0 && e.errs.length === 0, '4 the tank\'s gauge is at the bottom; no errors ' + errs.concat(e.errs).join(' | ')); await c.close(); }

if (want(5)) { /* like a real device: the browser does not say it is driven (navigator.webdriver false), so the game saves and loads, and the page's own quality step fires by itself */
  const b2 = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-blink-features=AutomationControlled'] });
  const c = await b2.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true }); await c.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  /* an old saved game, as the owner's iPad had: the plain level, a robot never started, saved */
  let { p, errs } = await open(c, '?game=gift&level=1'); await frames(p, 10);
  const old = await p.evaluate(() => { __giftUi.state().robots = [true, false, false]; __gift.save(); return { wd: navigator.webdriver, robots: JSON.stringify(__giftUi.state().robots), save: localStorage.getItem('li.gift.day1'), keys: Object.keys(localStorage).join() }; }); await p.close();
  ok(old.wd === false && typeof old.save === 'string' && old.save.length > 50 && /"robots":\[true,false,false\]/.test(old.save), '5 a real saved game is in this browser (li.gift.day1, ' + (old.save || '').length + ' bytes) with two robots never started');
  ({ p, errs } = await open(c, '?game=gift&level=1&garden=1', true)); await frames(p, 6); const s0 = await snap(p), dev = await p.evaluate(() => ({ dev: LI_DEVSTART.info(), robots: JSON.stringify(__giftUi.state().robots), off: __li.campstart.rt().sim().robots.filter(r => r.off || r.fault).length, save: localStorage.getItem('li.gift.day1') }));
  ok(s0.phase === 'suggested' && !/!/.test(s0.faults) && dev.off === 0 && !/false/.test(dev.robots) && !s0.badText, '5 the plain garden link on top of it: a fresh day, every robot working (' + s0.faults + ' ' + dev.robots + '), nothing on the screen points elsewhere ' + s0.badText);
  const texts = [], bads = /Not yet[^~]*|Fit a[^~]*|stalled[^~]*|spares crate[^~]*/gi, vis = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.offsetParent !== null && e.textContent.trim()).map(e => e.textContent.trim()).join(' ~ '));
  await p.waitForFunction(() => __garden.mode() === 'plant', null, { timeout: 900000 }); await p.waitForTimeout(6000); await p.locator('#gp-go').tap();
  for (let k = 0; k < 400; k++) { const m = (await vis()).match(bads); if (m) texts.push(m.join(' | ')); const s = await snap(p); if (s.bot && s.bot.here && s.bot.onLane) break; await p.waitForTimeout(1000); }
  const s2 = await snap(p); ok(s2.phase === 'working' && s2.bot.here && s2.bot.onLane && s2.tank.underRobot && texts.length === 0 && !/!/.test(s2.faults), '5 the real button is tapped and the collector comes to the plot in real time; at no moment did the screen say "Not yet", "Fit a", "stalled" or "spares crate" ' + [...new Set(texts)].join(' | '));
  await runTo(p, 'G.phase === "tending" && !G.tasks.length'); await frames(p, 4); const e = await snap(p), after = await p.evaluate(() => ({ save: localStorage.getItem('li.gift.day1'), tier: __garden.tier() }));
  ok(e.phase === 'tending' && e.prog.sown === 12 && e.prog.wet === 12 && kept(e) && !e.badText && errs.length === 0 && e.errs.length === 0, '5 the work is done: 12 sown, 12 watered, the counts add up, no errors ' + errs.concat(e.errs).join(' | '));
  { const we = await p.evaluate(() => __garden.wings(true)), sq = we.swaps.map(x => (x.from || '-') + '>' + (x.to || '-')).join(' ');
    ok(we.swaps.length === 8 && we.swaps.every(x => x.open === 1 && x.dist !== null && x.dist < .06) && e.late === 0 && e.box.length === 4 && e.doors.shut && Object.keys(we.hits).every(k => we.hits[k] === 0) && Object.keys(we.hidden).every(k => we.hidden[k].out === 0), '5 wings, like a real device: eight changes of hands (' + sq + '), each with the cases fully lifted and the wrist at the cradle (farthest ' + Math.max(...we.swaps.map(x => x.dist)) + ' m), none late; at the end the tools are inside, hidden, the cases shut (tools at ' + we.scale + ' of their size)');
    { const bm = we.boomMax || {}, sn = we.seen || {}; ok(we.smallArm && we.smallArm.drawn === false && bm.n > 100 && bm.foot < .01 && bm.rest < .01 && we.boom && we.boom.foot < .01 && sn.lines > 3000 && sn.lining + sn.tool + sn.tray + sn.smallArm === 0, '5 one arm, on its mount: the small arm is not drawn; over ' + bm.n + ' frames the boom\'s foot was never more than ' + bm.foot + ' m from its post, folded never more than ' + bm.rest + ' m from its rest; nothing shows through the shut cases (' + sn.lines + ' lines of sight)'); }
    console.log('NOTE 5 the nearest the arm came to a lifted case: ' + JSON.stringify(we.min)); }
  ok(dev.save === old.save && after.save === old.save, '5 the player\'s saved game (li.gift.day1) is byte for byte the same before, during and after the garden visit');
  console.log('NOTE 5 the page\'s own quality step during this part: ' + (after.tier.join(', ') || 'did not fire')); await c.close(); await b2.close(); }

await browser.close();
console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
