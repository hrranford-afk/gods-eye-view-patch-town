/* THE FIRST REAL ROAD (road_lay.js, road/lay_model.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/road-lay-page-test.js [only=1,2,3]      (slow: allow 20 minutes; one page test at a time)
   1 the plain level link (?game=gift&level=1&q=low): nothing of the road is fetched, nothing of it is on the page
   2 ?game=gift&level=1&road=1 at 698x890 (an iPad held upright): the robots suggest a line of stakes from camp to jetty on ground a robot can drive; the panel and its Approve button are on
     the screen and big enough to tap; a stake is dragged with the pointer and the line follows; a drag to where the line may not go is refused in plain words and the stake stays; the third
     robot is mended the game's own way; Approve calls the three robots off the crew; three work at the same moment; stone is beach + scoop + hopper + road + spilt = 300 kg at every sample
     and the stones drawn agree (3 a kg); the quality is forced to low in the middle of the job (the crab leaves the page: its scoop is handed to the roller, what it held is counted as
     spilt) and back to high: road, stakes, team, parts and the count survive; the road is finished and rolled; the robots go back to the camp
   3 the same job on the low setting with two robots, stepped once in steps of 1/30 s and once in steps of 0.4 s: the model's clock moves by exactly the time given, and the job takes the
     same time and ends with the same stone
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
const NOISE = /GL Driver|GPU stall|ReadPixels/, f = v => (+v).toFixed(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function load(qs, lay) {
  const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && __li.campstart && __li.campstart.rt() && __li.campstart.rt().sim().robots.every((r, i) => __li.campstart.rt().node(i)), null, { timeout: 900000 });
  if (lay) await p.waitForFunction(() => window.__roadlay && (__roadlay.ready() || __roadlay.failed()), null, { timeout: 900000 });
  return { p, c, errs, reqs };
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
/* everything a check reads, in one call */
const snap = p => p.evaluate(() => { const R = __roadlay, s = R.stone(), c = R.chips(), k = R.perKg; return { phase: R.phase(), say: R.say(), line: R.stoneLine(), s, c, audit: R.audit(), busy: R.busy(), bots: R.bots(), strip: R.strip(), stakeMesh: R.stakeMesh(), parts: R.parts(), team: R.team(), prog: R.progress(), scoop: R.scoop(), errs: R.errs(), lost: R.lost(), t: R.model().t,
  sum: s.beach + s.scoop + s.hopper + s.road + s.spilt, chipsOk: c.pile === s.beach * k && c.held === s.scoop * k && (c.fall + c.hopper + c.gone) === s.hopper * k && (c.drop + c.loose + c.packed) === (s.road + s.spilt) * k }; });
const kept = s => s.sum === 300 && s.s.all === 300 && s.audit.length === 0;
const allHere = p => p.waitForFunction(() => { const b = __roadlay.bots(); return Object.keys(b).length > 0 && Object.values(b).every(x => x.here); }, null, { timeout: 900000, polling: 500 });
const drag = async (p, h, dx, dy) => { await p.mouse.move(h.x, h.y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(h.x + dx * k / 6, h.y + dy * k / 6); await p.mouse.up(); };

if (want(1)) { const { p, c, errs, reqs } = await load('?game=gift&level=1&q=low');
  const r = await p.evaluate(() => ({ lay: typeof window.LI_ROADLAY, api: typeof window.__roadlay, model: typeof window.LI_LAY_MODEL, road: typeof window.LI_ROAD, panel: !!document.getElementById('rl-panel'), own: typeof __gift.own }));
  const RF = /road_lay\.js|lay_model\.js|\/road\.js|road_model\.js/; ok(!reqs.some(u => RF.test(u)), '1 the plain level link fetches no road file ' + reqs.filter(u => RF.test(u)).map(u => u.split('/').pop()).join(' '));
  ok(r.lay === 'undefined' && r.api === 'undefined' && r.model === 'undefined' && r.road === 'undefined' && !r.panel && errs.length === 0, '1 nothing of the road is on the plain page, no errors ' + errs.join(' | ')); await c.close(); }

if (want(2)) { const { p, c, errs } = await load('?game=gift&level=1&road=1&roadcrew=asfound', true);
  const a = await p.evaluate(() => ({ ready: __roadlay.ready(), failed: __roadlay.failed(), ends: __roadlay.ends(), st: __roadlay.stakes(), len: __roadlay.model().line.len, site: __roadlay.site(), kinds: __li.campstart.rt().sim().robots.map(r => r.kind + (r.fault ? '!' : '')) })), s0 = await snap(p);
  ok(a.ready && !a.failed && s0.phase === 'suggested' && /suggest/.test(s0.say) && /Drag a stake/.test(s0.say), '2 the robots suggest a line and say so: "' + s0.say + '"');
  const dF = Math.hypot(a.st[0].x - a.ends.fire.x, a.st[0].z - a.ends.fire.z), dJ = Math.hypot(a.st[a.st.length - 1].x - a.ends.jetty.x, a.st[a.st.length - 1].z - a.ends.jetty.z);
  ok(a.st.length >= 3 && a.len >= 6 && a.len <= 24 && dF < 9 && dJ < 12, '2 ' + a.st.length + ' stakes, ' + f(a.len) + ' m, from ' + f(dF) + ' m off the camp fire to ' + f(dJ) + ' m off the jetty');
  ok(a.st.every(q => q.drive) && await p.evaluate(() => { const L = __roadlay.model(), LM = __roadlay.LM; for (let s = 0; s <= L.line.len; s += .5) { const q = LM.ptAt(L.line, s); if (!LM.drivable(L.G, q.x, q.z).ok) return false; } return true; }), '2 every stake and every half metre of the line is on ground a robot can drive');
  ok(kept(s0) && s0.s.beach === 300 && s0.c.pile === 900 && s0.chipsOk && /beach 300 kg/.test(s0.line), '2 the beach patch holds 300 kg, drawn as 900 stones: "' + s0.line + '"');
  await p.click('#rl-look'); await frames(p, 6); await p.waitForTimeout(2500); await frames(p, 3);
  const ui = await p.evaluate(() => { const r = id => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom, show: getComputedStyle(e).display !== 'none', fs: parseFloat(getComputedStyle(e).fontSize) }; }; const h = document.querySelector('.rl-stake'); return { panel: r('rl-panel'), ok: r('rl-approve'), look: r('rl-look'), say: r('rl-say'), ta: h && getComputedStyle(h).touchAction, W: innerWidth, H: innerHeight, looks: __roadlay.lookInfo().looks }; });
  const st1 = await p.evaluate(() => __roadlay.stakes());
  ok(ui.panel.x >= 0 && ui.panel.r <= ui.W && ui.panel.b <= ui.H && ui.ok.show && ui.ok.h >= 44 && ui.ok.w >= 200 && ui.look.h >= 44 && ui.say.fs >= 15, '2 the panel is on the upright screen, Approve is ' + Math.round(ui.ok.w) + 'x' + Math.round(ui.ok.h) + ' px, the words are ' + ui.say.fs + ' px');
  ok(ui.looks === 1 && st1.every(q => q.handle && q.handle.w >= 44 && q.handle.x > 20 && q.handle.x < ui.W - 20 && q.handle.y > 20 && q.handle.y < ui.panel.y - 10) && ui.ta === 'none', '2 after Look every stake has a ' + (st1[0].handle ? st1[0].handle.w : 0) + ' px handle on the screen above the panel (' + st1.map(q => q.handle ? Math.round(q.handle.x) + ',' + Math.round(q.handle.y) : 'none').join(' ') + ')');
  /* drag a middle stake a little: the line follows */
  const mi = 1, before = st1[mi], sm0 = (await snap(p)).stakeMesh.builds; let moved = false;
  for (const dx of [36, -36]) { if (moved) break; await drag(p, before.handle, dx, 0); moved = await p.evaluate(() => __roadlay.moved() > 0); }
  await frames(p, 3); const st2 = await p.evaluate(() => __roadlay.stakes()), s2 = await snap(p), mv = Math.hypot(st2[mi].x - before.x, st2[mi].z - before.z);
  ok(moved && mv > .3 && mv < 4 && st2[mi].drive && s2.stakeMesh.builds > sm0 && s2.phase === 'suggested', '2 a stake dragged with the pointer moved ' + f(mv) + ' m, the string was strung again, the line is still good');
  ok(Math.abs(st2[mi].handle.x - st2[mi].sx) < 3 && Math.abs(st2[mi].handle.y - st2[mi].sy) < 3, '2 the handle sits on its stake after the drag');
  /* drag the camp end far off: refused, the stake stays */
  const e0 = st2[0], r0 = await p.evaluate(() => __roadlay.refusals()); await p.mouse.move(e0.handle.x, e0.handle.y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(e0.handle.x - 40 * k, e0.handle.y - 30 * k); await frames(p, 2);
  const mid = await p.evaluate(() => ({ say: __roadlay.say(), why: __roadlay.refuseWhy(), n: __roadlay.refusals(), st: __roadlay.stakes()[0], bad: document.getElementById('rl-say').className })); await p.mouse.up();
  ok(mid.n > r0 && Math.hypot(mid.st.x - a.st[0].x, mid.st.z - a.st[0].z) < 3.3 && /^The stake stays: /.test(mid.say) && mid.bad === 'bad' && !!mid.why, '2 a drag to where the line may not go is refused (' + mid.why + '): "' + mid.say + '"');
  /* approve with the crab still broken would give two robots; mend it the game's own way (a spare, a hold at the charging post) so the team is three */
  const fix = await p.evaluate(() => { const s = __giftUi.state(); s.spares = { open: true }; s.sp = Object.assign({}, s.sp, { battery: 1 }); __gift.startFit(2, 'fix'); const h = __gift.handHold('fitpost', 6); return { h, r: __li.campstart.rt().sim().robots.map(r => r.kind + ':' + (r.fault || 'ok')) }; });
  ok(a.kinds.join() === 'family,roller,crab!' && fix.r.join() === 'family:ok,roller:ok,crab:ok', '2 the camp has a collector, a roller and a broken crab; the crab is mended at the post (' + fix.r.join(' ') + ')');
  await frames(p, 2); await p.click('#rl-approve'); await frames(p, 2); const s3 = await snap(p);
  ok(s3.phase === 'working' && s3.team.size === 3 && s3.team.loader === 'crab' && s3.team.carrier === 'family' && s3.team.roller === 'roller' && await p.evaluate(() => getComputedStyle(document.getElementById('rl-approve')).display === 'none' && !document.querySelector('.rl-stake')), '2 a tap on Approve: three robots, the crab loads, the collector carries and spreads, the roller rolls; the handles are gone');
  const has = (s, u, part) => s.parts.some(q => q.unit === u && q.part === part && q.underRobot && q.inScene);
  ok(has(s3, 'family', 'hopper') && has(s3, 'family', 'spreader') && s3.scoop.host === 'crab', '2 the hopper and the spreader are on the collector, the scoop is on the crab');
  await allHere(p); const s4 = await snap(p), simSt = await p.evaluate(() => __li.campstart.rt().sim().robots.map(r => r.state));
  ok(Object.values(s4.bots).every(b => b.here && b.node && b.node.inScene) && simSt.every(x => x === 'task') && kept(s4), '2 the crew lets all three go to the road (' + simSt.join() + ')');
  /* work on: sample the count, look for three at work at once */
  let most = 0, bad = [], seen = {}, samples = 0, both = false;
  const run = async (steps, each) => { for (let k = 0; k < steps; k++) { await p.evaluate(e => { __roadlay.step(1 / 30, e); }, each); const s = await snap(p); samples++; most = Math.max(most, s.busy.length); if (s.busy.length >= 3) seen.three = s.say; if (!kept(s) || !s.chipsOk) bad.push(f(s.t) + ' s: ' + s.line + ' ' + JSON.stringify(s.c) + ' ' + s.audit.join(';')); if (s.prog.laidKg > 0 && s.s.beach > 150 && s.prog.rolledKg > 0) both = true; if (s.phase !== 'working') return s; } return snap(p); };
  let s5 = await run(20, 60);   /* 40 s of work */
  for (let k = 0; k < 500 && !(most >= 3 && s5.s.road >= 20); k++) s5 = await run(1, 15);
  for (let k = 0; k < 60 && s5.s.scoop === 0 && s5.busy.indexOf('crab') >= 0; k++) s5 = await run(1, 3);   /* (the drop comes while the crab holds stone, if it still digs) */
  await frames(p, 3); s5 = await snap(p);
  ok(most >= 3, '2 three robots work at the same moment (' + most + '): "' + seen.three + '"');
  ok(s5.s.road >= 20 && s5.strip.tris > 0 && s5.strip.inScene && s5.strip.lift > .01 && s5.strip.wide > .7, '2 stone lies on the line: ' + s5.s.road + ' kg, a strip of ' + s5.strip.secs + ' sections ' + f(s5.strip.wide) + ' m wide, lifted ' + f(s5.strip.lift) + ' m off the ground');
  /* the quality drops in the middle of the job */
  await p.evaluate(() => __li.setQuality('low')); await frames(p, 6); await p.evaluate(() => { __roadlay.step(1 / 30, 30); }); await frames(p, 3); const s6 = await snap(p), kindsLow = await p.evaluate(() => __li.campstart.rt().sim().robots.map(r => r.kind).join());
  ok(kindsLow === 'family,roller' && s6.lost.length === 1 && s6.lost[0].id === 'crab' && s6.phase === 'working' && s6.team.loader === 'roller' && s6.scoop.host === 'roller', '2 forced to low mid-job: the crab leaves the page, the roller takes the scoop, the work goes on ("' + s6.say + '")');
  ok(kept(s6) && s6.chipsOk && s6.s.spilt === (s6.lost[0].res.spilt || 0) && (s6.s.spilt === 10 || s5.s.scoop === 0), '2 what the crab held (' + (s6.lost[0].res.spilt || 0) + ' kg) is counted as spilt, not lost: ' + s6.line);
  ok(s6.strip.inScene && s6.strip.tris >= s5.strip.tris && s6.stakeMesh.inScene && Object.keys(s6.bots).filter(k => k !== 'crab').every(k => s6.bots[k].node && s6.bots[k].node.inScene) && has(s6, 'family', 'hopper') && has(s6, 'family', 'spreader') && s6.s.road >= s5.s.road && await p.evaluate(() => __roadlay.rebuilds() >= 2), '2 after the drop the road, the stakes, both robots and their parts are in the new scene; ' + s6.s.road + ' kg still on the road');
  let s7 = await run(12, 60); await p.evaluate(() => __li.setQuality('high')); await frames(p, 6); await p.evaluate(() => { __roadlay.step(1 / 30, 30); }); await frames(p, 3); const s8 = await snap(p);
  ok(s7.s.road >= s6.s.road && kept(s8) && s8.chipsOk && s8.strip.inScene && s8.stakeMesh.inScene && s8.team.loader === 'roller' && ['family', 'roller'].every(k => s8.bots[k].node && s8.bots[k].node.inScene) && has(s8, 'family', 'hopper') && (s8.phase === 'working' || s8.phase === 'done'), '2 back to high: road, stakes, team and parts are in the scene again, ' + s8.line);
  let s9 = s8; for (let k = 0; k < 30 && s9.phase === 'working'; k++) s9 = await run(10, 60);
  await frames(p, 4); s9 = await snap(p);
  ok(bad.length === 0, '2 beach + scoop + hopper + road + spilt was 300 kg, the log agreed and the stones drawn agreed at each of ' + samples + ' samples ' + bad.slice(0, 3).join(' | '));
  ok(both, '2 loading, laying and rolling overlapped (stone was rolled while the beach was still being dug)');
  ok(s9.phase === 'done' && s9.prog.packed === s9.prog.drops && s9.prog.drops > 0 && s9.prog.laid >= s9.prog.len - .3 && s9.s.rolled === s9.s.road && /laid and rolled/.test(s9.say), '2 the road is finished: "' + s9.say + '"');
  ok(kept(s9) && s9.chipsOk && s9.s.beach + s9.s.hopper + s9.s.road + s9.s.spilt === 300 && s9.s.scoop === 0, '2 at the end: ' + s9.line);
  ok(s9.strip.loose === 0 && s9.strip.rolled === s9.strip.secs && s9.strip.secs > 30 && s9.c.packed + s9.c.loose + s9.c.drop === (s9.s.road + s9.s.spilt) * 3, '2 the strip is drawn rolled along all of its ' + s9.strip.secs + ' sections');
  await p.evaluate(() => { __roadlay.step(1 / 30, 240); }); await p.waitForFunction(() => __roadlay.released() && __li.campstart.rt().sim().robots.filter(r => r.kind !== 'crab').every(r => r.state !== 'task'), null, { timeout: 300000, polling: 500 }).catch(() => 0); const back = await p.evaluate(() => ({ rel: __roadlay.released(), st: __li.campstart.rt().sim().robots.map(r => r.kind + ':' + r.state).join(' '), errs: __roadlay.errs() }));
  ok(back.rel && !/(family|roller):task/.test(back.st), '2 the robots are given back to the camp (' + back.st + ')');
  ok(back.errs.length === 0 && errs.length === 0, '2 no errors ' + back.errs.concat(errs).join(' | ')); await c.close(); }

if (want(3)) { const res = [];
  for (const dt of [1 / 30, .4]) { const { p, c, errs } = await load('?game=gift&level=1&road=1&roadcrew=asfound&q=low', true); await frames(p, 2);
    /* on the low setting the camp's broken robot is the roller: the approval is refused in plain words until it is mended (the game's own way: a spare, a hold at the post) */
    const no = await p.evaluate(() => { const r = __roadlay.approve(); return { ok: r && r.ok, text: r && r.text, phase: __roadlay.phase(), kinds: __li.campstart.rt().sim().robots.map(r => r.kind + (r.fault ? '!' : '')).join() }; });
    await p.evaluate(() => { const s = __giftUi.state(), i = __li.campstart.rt().sim().robots.findIndex(r => r.fault); s.spares = { open: true }; s.sp = Object.assign({}, s.sp, { battery: 1, track: 1, lamp: 1 }); __gift.startFit(i, 'fix'); __gift.handHold('fitpost', 6); });
    await frames(p, 2); const yes = await p.evaluate(() => { const r = __roadlay.approve(); return r && r.ok; }); const s0 = await snap(p); s0.no = no; s0.yes = yes; if (yes) await allHere(p);
    const t0 = await p.evaluate(() => __roadlay.model().t), nstep = Math.round(60 / dt); await p.evaluate(a => { __roadlay.step(a[0], a[1]); }, [dt, nstep]); const t1 = await p.evaluate(() => __roadlay.model().t);
    let s = await snap(p), bad = 0; for (let k = 0; k < 80 && s.phase === 'working'; k++) { await p.evaluate(a => { __roadlay.step(a[0], a[1]); }, [dt, Math.round(10 / dt)]); s = await snap(p); if (!kept(s) || !s.chipsOk) bad++; }
    res.push({ dt, no: s0.no, yes: s0.yes, team: s0.team || {}, clock: t1 - t0, want: dt * nstep, s, bad, took: s.t - t0, errs: errs.concat(s.errs) }); await c.close(); }
  const [A, B] = res;
  ok(A.no.kinds === 'family,roller!' && !A.no.ok && A.no.phase === 'suggested' && /roller/.test(A.no.text) && A.yes && B.yes, '3 on the low setting the roller is the broken robot: Approve is refused ("' + A.no.text + '") until it is mended');
  ok(A.team.size === 2 && A.team.loader === 'roller' && A.team.carrier === 'family' && B.team.size === 2, '3 on the low setting two robots are the team: the roller loads and rolls, the collector carries');
  ok(Math.abs(A.clock - A.want) < .7 && Math.abs(B.clock - B.want) < .7 && Math.abs(A.clock - B.clock) < .5, '3 60 s given in steps of 1/30 s moves the clock ' + f(A.clock) + ' s, in steps of 0.4 s ' + f(B.clock) + ' s (the page draws a frame or two meanwhile)');
  ok(A.s.phase === 'done' && B.s.phase === 'done' && A.bad === 0 && B.bad === 0 && kept(A.s) && kept(B.s), '3 both runs finish the road with the count whole: ' + A.s.line + ' / ' + B.s.line);
  ok(A.s.s.road === B.s.s.road && A.s.s.beach === B.s.s.beach && Math.abs(A.took - B.took) <= 10 + .08 * A.took, '3 the job takes the same time whatever the step: ' + f(A.took) + ' s and ' + f(B.took) + ' s');
  ok(A.errs.length === 0 && B.errs.length === 0, '3 no errors ' + A.errs.concat(B.errs).join(' | ')); }

await browser.close();
console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
