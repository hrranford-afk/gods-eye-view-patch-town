/* THE WORKBENCH FROM BARE GROUND (g-bench-4: frame/frame_model.js and A0_Workbench_Frame.json first, 23 steps, then the top, 12 steps; a closing step unpacks the tools onto the new bench). Earlier header: THE WORKBENCH TOP (bench_build.js, bench/bench_model.js, atlas/blueprints/A_Workbench_Three_Boards.json), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/bench-page-test.js [only=1,2]      (slow: allow 20 minutes; one page test at a time, long ones with nohup)
   1 the plain level link (?game=gift&level=1&q=low): no bench file is fetched, nothing of the bench is on the page
   2 ?game=gift&level=1&bench=1 at 698x890 (an iPad upright), touch, a sentinel is put in li.gift.day1 BEFORE the page loads: the button is there and big enough; the button is TAPPED
     (a real touch tap); the first move is within 15 s; the model text on the page is the blueprint file byte for byte; the build is run on in small steps (the page's own frame does
     the drawing between them), and at every small step: the drawn installed pieces are exactly installed(), audit() is ok, no piece moves more than 6 cm between two steps;
     the step text goes 1..12 in order; at every change of the installed set each installed piece's drawn centre is within 5 mm of the blueprint; in the middle of the work
     the quality is forced to low and the scene rebuilds: a crab exists on both tiers, the pieces are where they were; at the end: 15 of 15, 4 offcut objects of the right lengths
     in the scene, "The bench top is built.", the saved game li.gift.day1 is the sentinel, byte for byte (the flag never reads or writes it); zero page errors;
   FROM g-bench-2: the bench top stands beside the camp (within 6 m of the old camp bench, or the reported nearest clear spot) and no bench object overlaps a camp object */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const SENT = '{"sentinel":"bench-page-test","do":"not touch"}';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function ctx(sentinel) {
  const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
  if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  if (sentinel) await c.addInitScript(s => { try { if (localStorage.getItem('li.gift.day1') === null) localStorage.setItem('li.gift.day1', s); } catch (e) { } }, SENT);
  return c;
}
async function open(c, qs, bench) {
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (bench) { await p.waitForFunction(() => window.__bench && (__bench.ready() || __bench.failed()), null, { timeout: 900000 }); await p.waitForFunction(() => __bench.failed() || (__bench.crab().ready && __bench.collector().ready), null, { timeout: 900000 }); }
  return { p, errs, reqs };
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };

/* g-bench-3 (owner, iPad, 7 Dec: "the arm's not connected"): the arm is one chain and the hand holds what it carries, at every small step */
function armAcc() { const A = { gap: 0, gapAt: '', hold: 0, holdWhat: '', holdN: 0, body: 0, bodyWhat: '', twice: 0, twiceWhat: '', n: 0 };
  return { add: r => { if ((r.gap || 0) > A.gap) { A.gap = r.gap; A.gapAt = r.gapAt; } if ((r.hold || 0) > A.hold) { A.hold = r.hold; A.holdWhat = r.holdWhat; } A.holdN += r.holdN || 0; if ((r.body || 0) > A.body) { A.body = r.body; A.bodyWhat = r.bodyWhat; } A.twice += r.twice || 0; if (r.twiceWhat) A.twiceWhat = r.twiceWhat; A.n += r.n || 0; },
    report: tag => { ok(A.n > 1000 && A.gap < .01, tag + ' every joint of the arm meets (mount to shoulder, links, elbow, wrist, head): largest gap ' + (A.gap * 1000).toFixed(2) + ' mm over ' + A.n + ' small steps ' + (A.gap >= .01 ? A.gapAt : ''));
      ok(A.holdN > 500 && A.hold < .02, tag + ' the hand holds what it carries: the jaw pads / socket within ' + (A.hold * 1000).toFixed(1) + ' mm of the held board, batten or screw (' + A.holdN + ' holding steps; worst ' + A.holdWhat + ')');
      ok(A.body < .005, tag + ' no carried piece goes into the crab\'s body or dome (deepest ' + (A.body * 1000).toFixed(1) + ' mm ' + (A.bodyWhat || '') + ')');
      ok(A.twice === 0, tag + ' every installed piece is drawn exactly once (' + A.twice + ' bad steps ' + A.twiceWhat + ')'); } }; }

if (want(1)) {
  const c = await ctx(false), { p, errs, reqs } = await open(c, '?game=gift&level=1&q=low', false);
  const RF = /bench_build\.js|bench_blueprint\.js|frame_blueprint\.js|frame_model\.js|bench_model\.js|dev_start\.js|\/road\.js|garden_plot\.js/;
  const r = await p.evaluate(() => ({ api: typeof window.__bench, bp: typeof window.LI_BENCH_BP_TEXT, lb: typeof window.LI_BENCH, panel: !!document.getElementById('bn-panel'), key: localStorage.getItem('li.gift.day1') }));
  ok(!reqs.some(u => RF.test(u)), '1 the plain level link fetches no bench file ' + reqs.filter(u => RF.test(u)).join(','));
  ok(r.api === 'undefined' && r.bp === 'undefined' && r.lb === 'undefined' && !r.panel && errs.length === 0, '1 nothing of the bench is on the plain page, no page errors ' + JSON.stringify(r) + errs.join('|'));
  await c.close();
}

if (want(2)) {
  const c = await ctx(true), { p, errs, reqs } = await open(c, '?game=gift&level=1&bench=1', true);
  const a = await p.evaluate(() => { const r = id => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom, show: getComputedStyle(e).display !== 'none' && b.width > 0, fs: parseFloat(getComputedStyle(e).fontSize), text: e.textContent }; };
    return { failed: __bench.failed(), W: innerWidth, H: innerHeight, panel: r('bn-panel'), go: r('bn-go'), say: r('bn-say'), count: __bench.countLine(), bpText: window.LI_BENCH_BP_TEXT, key: localStorage.getItem('li.gift.day1'), crab: __bench.crab(), hint: !!document.querySelector('.hint,#hint') && getComputedStyle(document.querySelector('.hint,#hint')).display !== 'none' }; });
  ok(!a.failed, '2 the bench page is ready (' + a.failed + ')');
  ok(a.go.show && a.go.h >= 44 && a.go.w >= 200 && a.panel.x >= 0 && a.panel.r <= a.W && a.panel.b <= a.H && /Build the bench/.test(a.go.text) && a.say.fs >= 15, '2 the green button "' + a.go.text + '" is on the screen, ' + Math.round(a.go.w) + 'x' + Math.round(a.go.h) + ' px, text ' + a.say.fs + ' px');
  ok(a.bpText === JSON.stringify(fs.readFileSync(path.join(ROOT, 'atlas/blueprints/A_Workbench_Three_Boards.json'), 'utf8')) || a.bpText === fs.readFileSync(path.join(ROOT, 'atlas/blueprints/A_Workbench_Three_Boards.json'), 'utf8'), '2 the blueprint text on the page is the JSON file, byte for byte');
  ok(a.key === SENT, '2 before the tap the saved game is untouched');
  { const ft = await p.evaluate(() => ({ t: window.LI_FRAME_BP_TEXT, sc: __bench.siteCheck(), tw: __bench.toolsWhere(), cr: __bench.crab(), site: __bench.site() })); ok(ft.t === fs.readFileSync(path.join(ROOT, 'atlas/blueprints/A0_Workbench_Frame.json'), 'utf8'), '2 the frame blueprint text on the page is the JSON file, byte for byte');
    ok(ft.sc.here === 0 && ft.sc.bad.length === 0, '2 before the tap the site is bare ground: nothing of the bench there (' + ft.sc.bad.join(', ') + ')');
    ok(ft.tw.every(t => t.at === 'bench' && (t.sup || t.ok)), '2 before the tap every tool and ledge lies on the camp bench: ' + ft.tw.map(t => t.kind + ':' + t.at).join(' '));
    console.log('INFO camp corner ' + JSON.stringify(ft.site.camp && ft.site.camp.pick) + ' pad terrain ' + JSON.stringify(ft.site.pad)); }
  ok(a.crab.ready && a.crab.inScene && /Frame 0 of 54 in place, offcuts 0 of 7\. Top 0 of 15, offcuts 0 of 4\./.test(a.count), '2 a crab is in the scene; "' + a.count + '"');
  /* the site: beside the camp, as near the old bench as there is clear ground; no bench object on a camp object */
  const cl = await p.evaluate(() => ({ c: __bench.clash(), s: __bench.site() })), alts = (cl.s.info.alts || []).map(x => x.dist).filter(v => v !== null), bestAlt = alts.length ? Math.min(...alts) : 1e9;
  /* g-bench-5: the camp work area is in the open: camp table, saw station, crab parking, collector parking and the site measured box to box, 0.6 m apart and 0.6 m from every scene triangle that stands over the ground */
  const lay = await p.evaluate(() => __bench.layoutCheck()); console.log('INFO layout ' + JSON.stringify(lay));
  ok(lay.pairs.length === 12 && lay.minPair >= .6 && lay.minScene >= .6 && lay.bad.length === 0, '2 the camp work area is clear: least gap between camp objects ' + lay.minPair.toFixed(2) + ' m, to the scene ' + lay.minScene.toFixed(2) + ' m, collector path ' + lay.path[0] + ' m ' + lay.bad.join(', '));
  ok(Math.abs(lay.siteDist - 6) <= 1.5, '2 the build site is ' + lay.siteDist + ' m from the camp work area anchor (about 6 m wanted)');
  ok(cl.c.n > 200 && cl.c.bad.length === 0, '2 no bench object (' + cl.c.parts + ' parts, the crab included) overlaps a camp object, a kit piece, a work site, a robot lane or the yard: ' + cl.c.n + ' pairs, least clearance ' + cl.c.minClear.toFixed(2) + ' m ' + cl.c.bad.slice(0, 3).join(', '));
  console.log('INFO site: bench top centre ' + (cl.c.distOld || 0).toFixed(2) + ' m from the camp bench, found by the "' + (cl.s.info.level) + '" rules; ' + JSON.stringify(cl.s.info.alts));
  const BPJ = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/blueprints/A_Workbench_Three_Boards.json'), 'utf8')), CEN = {}; for (const pc of BPJ.pieces) CEN[pc.id] = pc.centre_m;
  for (const pc of JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/blueprints/A0_Workbench_Frame.json'), 'utf8')).pieces) CEN[pc.id] = pc.centre_m;
  let dirtBad = [], toolBad = [], siteBad = [], fmism = 0, fauditBad = 0;
  /* the real touch tap on the button */
  const tap0 = Date.now(); await p.tap('#bn-go'); await p.waitForFunction(() => __bench.started(), null, { timeout: 60000 });
  await p.evaluate(() => __bench.resetJump());
  await p.waitForFunction(() => __bench.tapInfo().moveAt, null, { timeout: 60000 });
  const ti = await p.evaluate(() => __bench.tapInfo()); ok(ti.firstMoveMs !== null && ti.firstMoveMs < 15000, '2 work starts ' + Math.round(ti.firstMoveMs) + ' ms after the tap (limit 15000)');
  const AR = armAcc(); const seq = []; let mism = 0, auditBad = 0, centreBad = [], lastSet = '', lowDone = false, checked = 0, uiMis = 0, maxJump = 0, lowInfo = null, lastNo = 0;
  for (let it = 0; it < 2500; it++) {
    const r = await p.evaluate(() => {
      const o = { mism: 0, auditBad: 0, nos: [], sets: [], jump: 0 };
      for (let i = 0; i < 90 && !__bench.finished(); i++) {
        __bench.step(1 / 30, 1);
        const di = __bench.drawnInstalled().slice().sort().join(), mi = __bench.installed().slice().sort().join(); if (di !== mi) o.mism++;
        if (!__bench.audit().ok) o.auditBad++; if (!__bench.faudit().ok) o.fauditBad = (o.fauditBad || 0) + 1;
        { const fd = __bench.fdrawnInstalled().slice().sort().join(), fm = __bench.finstalled().slice().sort().join(); if (fd !== fm) { o.fmism = (o.fmism || 0) + 1; o.fmWhat = fd.length + '/' + fm.length; } }
        { const D = __bench.dirt(), e = 1e-9; let gIn = 0; for (const L of D.legs) { gIn += L.gravel; const bad = [];
            if (Math.abs(L.dug - L.heap - L.scoop - L.returned) > e) bad.push('sand not balanced'); if (L.heap > e && Math.abs(L.heapDrawn - L.heap) > 1e-6) bad.push('heap drawn ' + L.heapDrawn + ' not ' + L.heap);
            if (L.bed && (Math.abs(L.gravel - D.vol.bed) > e || Math.abs(L.dug - D.vol.pocket) > e)) bad.push('bed in but gravel ' + L.gravel + ' dug ' + L.dug);
            if (L.fill && (Math.abs(L.returned - D.vol.fill) > e || Math.abs(L.heap - (D.vol.pocket - D.vol.fill)) > e || L.holeShown)) bad.push('fill in but returned ' + L.returned + ' heap ' + L.heap);
            if (bad.length && (o.dirt || []).length < 3) (o.dirt = o.dirt || []).push(L.n + ': ' + bad.join(', ')); }
          if (Math.abs(D.tub + gIn + D.scoopGravel - D.tub0) > e && (o.dirt || []).length < 3) (o.dirt = o.dirt || []).push('gravel not balanced'); }
        { const tw = __bench.toolsWhere().filter(t => !t.sup && !t.ok); if (tw.length && (o.tool || []).length < 3) (o.tool = o.tool || []).push(tw.map(t => t.kind + ':' + t.at).join(',')); }
        { const sc = __bench.siteCheck(); if (sc.bad.length && (o.site || []).length < 3) (o.site = o.site || []).push(sc.bad.slice(0, 3).join(',')); }
        const m = /^Step (\d+) of 35/.exec(__bench.say()); const no = m ? +m[1] : (/workshop/.test(__bench.say()) ? 36 : 0); if (!o.nos.length || o.nos[o.nos.length - 1] !== no) o.nos.push(no);
        if (!o.sets.length || o.sets[o.sets.length - 1] !== mi) { o.sets.push(mi); }
        const a = __bench.armInfo(); if (a.maxGap > (o.gap || 0)) { o.gap = a.maxGap; o.gapAt = JSON.stringify(a.gaps); } if (a.hold !== null && a.hold > (o.hold || 0)) { o.hold = a.hold; o.holdWhat = a.holdWhat; } if (a.hold !== null) o.holdN = (o.holdN || 0) + 1;
        if (a.body > (o.body || 0)) { o.body = a.body; o.bodyWhat = a.holdWhat + ' in ' + a.bodyWhat; } const dc = __bench.drawnCount(); for (const id of __bench.installed()) if (dc[id] !== 1) { o.twice = (o.twice || 0) + 1; o.twiceWhat = id + ' x' + dc[id]; } o.n = (o.n || 0) + 1;
      }
      o.jump = __bench.jump().max; o.what = __bench.jump().what; o.fin = __bench.finished(); o.d = __bench.drawn(); o.inst = __bench.installed().concat(__bench.finstalled()); o.ui = __bench.uiText(); o.say = __bench.say(); o.err = __bench.errs(); o.ref = __bench.refusal();
      return o;
    });
    AR.add(r); mism += r.mism; auditBad += r.auditBad; fmism += r.fmism || 0; fauditBad += r.fauditBad || 0; if (r.dirt) dirtBad.push(...r.dirt); if (r.tool) toolBad.push(...r.tool); if (r.site) siteBad.push(...r.site); if (r.fmism && it < 400) console.log('INFO frame mismatch ' + r.fmWhat); maxJump = Math.max(maxJump, r.jump);
    for (const no of r.nos) if (no && seq[seq.length - 1] !== no) seq.push(no);
    const key = r.inst.slice().sort().join(',');
    if (key !== lastSet) { lastSet = key; checked++;
      for (const id of r.inst) { const d = r.d[id], c = CEN[id]; if (!d || !d.centre || !c) { centreBad.push(id + ' (no centre)'); continue; } const e = Math.hypot(d.centre[0] - c[0], d.centre[1] - c[1], d.centre[2] - c[2]); if (e > .005) centreBad.push(id + ' ' + (e * 1000).toFixed(1) + ' mm'); } }
    if (r.ui.say !== r.say && it % 5 === 0) uiMis++;
    if (r.ref) { ok(false, '2 the model refused a step: ' + JSON.stringify(r.ref)); break; }
    if (!lowDone && r.inst.length >= 30) {   /* the middle of the work: the page is switched to low quality and rebuilds the scene */
      const hi = await p.evaluate(() => ({ crab: __bench.crab(), tier: __li.stats().quality, rb: __bench.rebuilds() })); await p.evaluate(() => __li.setQuality('low')); await frames(p, 8);
      const lo = await p.evaluate(() => ({ crab: __bench.crab(), tier: __li.stats().quality, rb: __bench.rebuilds(), di: __bench.drawnInstalled().slice().sort().join(), mi: __bench.installed().slice().sort().join(), rep: __bench.report(), off: __bench.offcutsDrawn().filter(o => o.inScene).length }));
      ok(hi.crab.ready && hi.crab.inScene && lo.crab.ready && lo.crab.inScene && lo.tier === 'low', '2 a crab exists on both tiers (' + hi.tier + ' then ' + lo.tier + '), rebuilds ' + hi.rb + ' -> ' + lo.rb);
      ok(lo.di === lo.mi && lo.rep.added > 20 && lo.off >= 1, '2 after the quality change the drawn installed pieces are still installed() and the offcuts are in the scene (' + lo.off + ', ' + lo.rep.added + ' bench objects)'); lowInfo = lo; lowDone = true; }
    await frames(p, 1);
    if (r.fin) break;
  }
  const fin = await p.evaluate(() => ({ finst: __bench.finstalled().length, foff: __bench.foffcuts().length, fdone: __bench.fdone(), faudit: __bench.faudit(), readings: __bench.readings(), tw: __bench.toolsWhere(), ws: __bench.workshop(), trailer: __bench.trailerSpot(), sim: __bench.simT(), say: __bench.say(), count: __bench.countLine(), fin: __bench.finished(), inst: __bench.installed().length, offc: __bench.offcuts().length, off: __bench.offcutsDrawn(), audit: __bench.audit(), reach: __bench.reachErr(), done: __bench.modelDone(), key: localStorage.getItem('li.gift.day1'), errs: __bench.errs(), crabHidden: __bench.hidden() }));
  ok(seq.join(',') === Array.from({ length: 36 }, (_, i) => i + 1).join(','), '2 the step text goes 1..35 in order, then the workshop: ' + seq.join(','));
  ok(fmism === 0, '2 the drawn installed frame pieces always equal the frame model\'s installed() (mismatches ' + fmism + ')');
  ok(fauditBad === 0 && fin.faudit.ok, '2 the frame model\'s audit() was ok at every small step (bad ' + fauditBad + ')');
  ok(dirtBad.length === 0, '2 holes, heaps and gravel match the blueprint at every small step (sand out = heap + scoop + put back; bed = gravel laid; fill = sand put back) ' + dirtBad.slice(0, 3).join(' | '));
  ok(toolBad.length === 0 && fin.tw.every(t => t.at === 'home' && (t.sup || t.ok)), '2 every tool was in exactly the one place it is said to be (camp bench, shell bay, wrist), at every small step; at the end all are on the new bench ' + toolBad.slice(0, 3).join(' | '));
  ok(siteBad.length === 0, '2 nothing was on the site before the crab or the collector brought it ' + siteBad.slice(0, 3).join(' | '));
  ok(fin.finst === 54 && fin.foff === 7 && fin.fdone && Object.values(fin.readings).length === 4 && Object.values(fin.readings).every(v => Math.abs(v - .9) <= .001), '2 the frame: 54 of 54, 7 offcuts, frame_ready; probe readings ' + JSON.stringify(fin.readings));
  ok(fin.ws && /workshop/.test(fin.say), '2 the closing step: "' + fin.say + '"; trailer spot ' + JSON.stringify(fin.trailer));
  console.log('INFO sim clock to the end ' + fin.sim.toFixed(0) + ' s (real time at the default speed: about ' + (fin.sim / 2.2).toFixed(0) + ' s)');
  ok(mism === 0, '2 the drawn installed pieces always equal installed() (mismatches ' + mism + ' in every small step)');
  ok(auditBad === 0 && fin.audit.ok, '2 audit() was ok at every small step (bad ' + auditBad + ')');
  ok(checked >= 10 && centreBad.length === 0, '2 each installed piece\'s drawn centre is within 5 mm of the blueprint at all ' + checked + ' changes of the set ' + centreBad.slice(0, 5).join(', '));
  ok(maxJump < .06, '2 no piece, tool or crab moved more than 6 cm between two small steps (max ' + (maxJump * 100).toFixed(1) + ' cm)');
  const L = fin.off.filter(o => o.inScene && o.plan === 'A').map(o => +o.L.toFixed(3)).sort((x, y) => x - y);
  ok(fin.off.length === 11 && L.length === 4 && Math.abs(L[0] - .094) < .001 && L.slice(1).every(v => Math.abs(v - .597) < .001), '2 four offcut objects are in the scene at the end: ' + L.join(', '));
  ok(fin.fin && fin.inst === 15 && fin.offc === 4 && fin.done && /The bench top is built\./.test(fin.say) && /Frame 54 of 54 in place, offcuts 7 of 7\. Top 15 of 15, offcuts 4 of 4\./.test(fin.count), '2 the end: "' + fin.say + '" / "' + fin.count + '"');
  ok(fin.reach === 0, '2 the hand always reached what it was sent to (reach errors ' + fin.reach + ')');
  ok(fin.key === SENT, '2 the saved game li.gift.day1 is byte for byte the sentinel');
  ok(!reqs.some(u => /\/road\.js/.test(u)) && errs.length === 0 && fin.errs.length === 0, '2 no page errors: ' + errs.concat(fin.errs).slice(0, 3).join(' | '));
  AR.report('2 (high, then low from the middle)');
  console.log('INFO crew crab nodes hidden while the flag is on: ' + fin.crabHidden + '; uiMismatch samples ' + uiMis);
  await c.close();
}
if (want(3)) {   /* the whole build on the low tier (the iPad's usual), the arm and the hand checked at every small step */
  const c = await ctx(true), { p, errs } = await open(c, '?game=gift&level=1&bench=1', true);
  await p.evaluate(() => __li.setQuality('low')); await frames(p, 8); await p.tap('#bn-go'); await p.waitForFunction(() => __bench.started(), null, { timeout: 60000 });
  const AR = armAcc(); let fin = false;
  for (let it = 0; it < 2500 && !fin; it++) {
    const r = await p.evaluate(() => { const o = {}; for (let i = 0; i < 90 && !__bench.finished(); i++) { __bench.step(1 / 30, 1);
        const a = __bench.armInfo(); if (a.maxGap > (o.gap || 0)) { o.gap = a.maxGap; o.gapAt = JSON.stringify(a.gaps); } if (a.hold !== null && a.hold > (o.hold || 0)) { o.hold = a.hold; o.holdWhat = a.holdWhat; } if (a.hold !== null) o.holdN = (o.holdN || 0) + 1;
        if (a.body > (o.body || 0)) { o.body = a.body; o.bodyWhat = a.holdWhat + ' in ' + a.bodyWhat; } const dc = __bench.drawnCount(); for (const id of __bench.installed()) if (dc[id] !== 1) { o.twice = (o.twice || 0) + 1; o.twiceWhat = id + ' x' + dc[id]; } o.n = (o.n || 0) + 1;
      } o.fin = __bench.finished(); return o; });
    AR.add(r); fin = r.fin; await frames(p, 1); }
  const q = await p.evaluate(() => ({ tier: __li.stats().quality, inst: __bench.installed().length, finst: __bench.finstalled().length, key: localStorage.getItem('li.gift.day1') }));
  ok(fin && q.tier === 'low' && q.inst === 15 && q.finst === 54 && q.key === SENT && errs.length === 0, '3 the whole build ran on the low tier: ' + q.inst + ' of 15, tier ' + q.tier + ', save untouched ' + (q.key === SENT) + ', errors ' + errs.length);
  AR.report('3 (low, whole build)'); await c.close();
}
await browser.close();
console.log(n + ' checks, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
