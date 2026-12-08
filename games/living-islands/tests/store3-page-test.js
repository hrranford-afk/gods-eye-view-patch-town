/* THE STONE STORE PART 2 page test (store3_build.js, ?game=gift&level=1&store=3). Headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/store3-page-test.js [only=1,2] [shots=1]   (slow: one page test at a time, detached)
   1 the default look is unchanged; the plain level link, &store=3 with &bench=1, and &store=2 fetch no store3 file
   2 ?game=gift&level=1&store=3 at 698x890, touch, a sentinel in li.gift.day1: starts from part 1's end state; the panel; a real tap; then in small steps: drawn installed = installed; steps 1..N in order;
     no jumps over 6 cm; at the end every part-2 piece counted and within 5 mm of the blueprint (+20 mm footing rise), the four panels together = the blueprint 'roof' within 5 mm;
     the crane arm: fitted, reach never over 2.6 m, every load within the chart, outriggers up whenever the crab walked and down for every high action, high work within 2.0 m;
     brake on whenever the drive stopped; no sling/hook off a piece that was off its supports; a 50 mm trial lift and pause for each beam and panel; every dock rear-first (within 15 deg);
     the probe touched each post top (plumb) after all six braces and before any guy came off; guys off one at a time; nothing through the crab or the collector; the end card; the save untouched; no page errors.
   the claws as clamps (clamps.js, Harry 8 Dec): 2 body claws + 2 spares in the backpack; every let-go of a piece by the winch or the arm held by a closed claw, chock or screw (floatBad 0);
     no claw ever overlaps a piece; the kit line "Clamps: n on, m in pack" shown throughout; at the end every claw is back in the pack or on the body.
   shots=1 writes crane_outriggers, side_beam_on, clamp_beam, clamp_rail, clamp_brace, panel_sliding, (clamp_panel if a claw fits a panel), finished_store to shots/store/s4/ (698x890). */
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
const SENT = '{"sentinel":"store3-page-test","do":"not touch"}';
const BPTXT = fs.readFileSync(path.join(ROOT, 'atlas/blueprints/B_Stone_Store.json'), 'utf8');
const SHOTDIR = path.join(ROOT, 'shots/store/s4');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function ctx(sentinel) {
  const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
  if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  if (sentinel) await c.addInitScript(s => { try { if (localStorage.getItem('li.gift.day1') === null) localStorage.setItem('li.gift.day1', s); } catch (e) { } }, SENT);
  return c;
}
const RF = /store3_build\.js/;
if (want(1)) {
  { const c = await ctx(false), p = await c.newPage(); p.setDefaultTimeout(900000); await p.goto('file://' + ROOT + '/islands_look.html?ui=0&q=high&seed=1122');
    await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
    const r = await p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r.hash === '8d962c0c' && r.tris === 88790, '1 the default look is unchanged: hash ' + r.hash + ', ' + r.tris + ' triangles'); await c.close(); }
  for (const [qs, what] of [['?game=gift&level=1&q=low', 'the plain level link'], ['?game=gift&level=1&store=3&bench=1', '&store=3 with &bench=1'], ['?game=gift&level=1&store=2', '&store=2']]) {
    const c = await ctx(false), p = await c.newPage(), reqs = []; p.on('request', r => reqs.push(r.url()));
    await p.goto('file://' + ROOT + '/islands_look.html' + qs); await p.waitForTimeout(5000);
    ok(!reqs.some(u => RF.test(u)) && await p.evaluate(() => typeof window.__store3 === 'undefined'), '1 ' + what + ' loads no store3 file'); await c.close(); }
}
if (want(2)) {
  const c = await ctx(true), p = await c.newPage(); p.setDefaultTimeout(1800000); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); });
  await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=3');
  await p.waitForFunction(() => window.__store3 && (__store3.failed() || (__store3.ready() && __store3.crab().ready)), null, { timeout: 1800000 });
  const a = await p.evaluate(() => { const r = id => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { h: b.height, r: b.right, b: b.bottom, x: b.x, show: getComputedStyle(e).display !== 'none' && b.width > 0, text: e.textContent }; };
    return { failed: __store3.failed(), errs: __store3.errs(), W: innerWidth, H: innerHeight, panel: r('sb-panel'), go: r('sb-go'), look: r('sb-look'), count: __store3.countLine(), bpText: window.LI_STORE2_BP_TEXT, key: localStorage.getItem('li.gift.day1'), p3: __store3.part3(), fr: __store3.frames(), inst: __store3.installed().length }; });
  ok(!a.failed, '2 the store page is ready (' + a.failed + ' ' + a.errs.join('|') + ')');
  ok(a.bpText === BPTXT, '2 the blueprint text on the page is atlas/blueprints/B_Stone_Store.json, byte for byte');
  ok(a.go.show && a.go.h >= 44 && /Build the stone store \(part 2\)/.test(a.go.text) && a.look.show && a.panel.x >= 0 && a.panel.r <= a.W && a.panel.b <= a.H, '2 the panel: "' + a.go.text + '" / "' + a.look.text + '"');
  ok(a.p3.done1 === 54 && a.inst === 54 && a.fr.R.ang === 0 && a.fr.F.ang === 0 && a.p3.guys === 4, '2 starts from part 1\'s end state: ' + a.p3.done1 + ' part-1 pieces standing, both frames up, ' + a.p3.guys + ' frame guys');
  ok(new RegExp('Pieces 0 of ' + a.p3.n3 + ' in place').test(a.count), '2 the count line: "' + a.count + '"');
  ok(a.key === SENT, '2 before the tap the saved game is untouched');
  const cl = await p.evaluate(() => { const c = __store3.clash(); return { n: c.n, bad: c.bad, minGap: c.minGap, benchGap: c.benchGap, site: __store3.site() }; });
  ok(cl.n > 20 && cl.bad.length === 0 && cl.minGap >= .6, '2 nothing overlaps: the work area keeps ' + cl.minGap.toFixed(2) + ' m from the nearest of ' + cl.n + ' scene objects ' + cl.bad.slice(0, 4).join('; '));
  ok(cl.site.info && cl.site.info.why.plot, '2 on part 1\'s site: the island plan\'s stone store plot');
  await p.tap('#sb-go'); await p.waitForFunction(() => __store3.started(), null, { timeout: 60000 }); await p.evaluate(() => __store3.resetJump());
  await p.waitForFunction(() => __store3.tapInfo().moveAt, null, { timeout: 60000 });
  const ti = await p.evaluate(() => ({ t: __store3.tapInfo(), music: __store3.music() })); ok(ti.t.firstMoveMs < 15000, '2 work starts ' + Math.round(ti.t.firstMoveMs) + ' ms after the tap'); ok(ti.music, '2 the music player started on the tap');
  const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTDIR, { recursive: true }); await p.waitForTimeout(3000); await p.screenshot({ path: path.join(SHOTDIR, name + '.png') }); console.log('INFO picture ' + name); };
  const taken = new Set(); let seq = [], mism = 0, mWhat = '', fin = false, maxJump = 0, jWhat = '', panelBad = 0, kitBad = 0, kitSeen = new Set();
  for (let it = 0; it < 40000 && !fin; it++) {
    const r = await p.evaluate(() => { const o = { mism: 0 };
      for (let i = 0; i < 60 && !__store3.finished() && !__store3.failed(); i++) { __store3.step(1 / 30, 1); if (i % 15) continue; const di = __store3.drawnInstalled().slice().sort().join(), mi = __store3.installed().slice().sort().join(); if (di !== mi) { o.mism++; o.mWhat = di.length + ' / ' + mi.length; } }
      const u = __store3.uiText(); const cw = __store3.clamps().where.filter(c => c.name.indexOf('store3_clamp') === 0); return Object.assign(o, { cw, n: __store3.stepNo(), fin: __store3.finished(), failed: __store3.failed(), jump: __store3.jump(), say: u.say, count: u.count, cr: __store3.crane(), p3: __store3.part3() }); });
    mism += r.mism; if (r.mWhat) mWhat = r.mWhat; if (r.jump.max > maxJump) { maxJump = r.jump.max; jWhat = r.jump.what + ' ' + (r.jump.at || ''); } await p.evaluate(() => __store3.resetJump());
    if (!seq.length || seq[seq.length - 1] !== r.n) { seq.push(r.n); console.log('INFO step ' + r.n + ' at ' + new Date().toISOString().slice(11, 19)); }
    if (!r.fin && !(/Step \d+ of \d+/.test(r.say) && /Pieces \d+ of \d+/.test(r.count))) panelBad++;
    if (!(/Clamps: 2 on, \d in pack/.test(r.say) && /Clamps: 2 on, \d in pack/.test(r.count))) kitBad++; for (const c of r.cw) kitSeen.add(c.at);
    if (r.failed) { ok(false, '2 the crab stopped: ' + r.failed); break; }
    fin = r.fin;
    if (SHOTS) {
      if (r.n === 1 && r.cr.fitted && r.cr.out >= 1 && !taken.has('crane')) { taken.add('crane'); await p.evaluate(() => __store3.aim('crane', true)); await shot('crane_outriggers'); }
      if (r.n === 3 && !taken.has('beam')) { taken.add('beam'); await p.evaluate(() => __store3.aim('beams', true)); await shot('side_beam_on'); }
      const onJ = r.cw.find(c => c.at === 'joint' && c.open === 0);
      if (onJ && /^side[LR]$/.test(onJ.on) && !taken.has('cbeam')) { taken.add('cbeam'); await shot('clamp_beam'); }
      if (onJ && /^roofP/.test(onJ.on) && !taken.has('cpanel')) { taken.add('cpanel'); await shot('clamp_panel'); }
      if (onJ && /^rail[FR]$/.test(onJ.on) && !taken.has('crail')) { taken.add('crail'); await shot('clamp_rail'); }
      if (onJ && /^brace/.test(onJ.on) && !taken.has('cbrace')) { taken.add('cbrace'); await shot('clamp_brace'); }
      if (r.p3.phase === 'draw' && !taken.has('panel')) { taken.add('panel'); await p.evaluate(() => __store3.aim('roof', true)); await shot('panel_sliding'); }
    }
  }
  const want_ = Array.from({ length: await p.evaluate(() => __store3.nSteps()) }, (_, i) => i + 1).join(',');
  ok(fin, '2 the build finished');
  ok(seq.filter(x => x > 0).join(',') === want_, '2 the steps go in order: ' + seq.join(','));
  ok(panelBad === 0, '2 the panel showed "Step n of N" and the piece count throughout (' + panelBad + ' bad)');
  ok(mism === 0, '2 the drawn installed pieces were always exactly the installed set (' + mism + ' mismatches ' + mWhat.slice(0, 120) + ')');
  ok(maxJump <= .06, '2 nothing jumped more than 6 cm between small steps: ' + maxJump.toFixed(3) + ' m (' + jWhat + ')');
  const e = await p.evaluate(() => ({ d: __store3.drawn(), inst: __store3.installed(), n: __store3.nPieces(), r: __store3.rules(), key: localStorage.getItem('li.gift.day1'), count: __store3.countLine(), p3: __store3.part3(), cr: __store3.crane(), x: __store3.extra(), say: __store3.say(), card: __store3.card() }));
  ok(e.inst.length === e.n && e.p3.done3 === e.p3.n3, '2 every piece counted and in place: part 2 ' + e.p3.done3 + ' of ' + e.p3.n3 + ', all ' + e.inst.length + ' of ' + e.n + ' ("' + e.count + '")');
  let worst = 0, wid = '', plumb = 0, pid = ''; for (const id in e.d) { const o = e.d[id]; if (!o.centre) continue; const d = Math.hypot(o.centre[0] - o.want[0], o.centre[1] - o.want[1], o.centre[2] - o.want[2]); if (d > worst) { worst = d; wid = id; } if (o.tiltDeg !== undefined && o.tiltDeg > plumb) { plumb = o.tiltDeg; pid = id; } }
  ok(worst <= .005, '2 every piece within 5 mm of the blueprint (+20 mm footing rise): worst ' + (worst * 1000).toFixed(2) + ' mm (' + wid + ')');
  ok(e.p3.roof && e.p3.roof.worst <= .005 && Math.abs(e.p3.roof.mass - e.p3.roof.bpMass) < .05, '2 the four panels together are the blueprint roof (2.95 x 1.90 x 0.07 m): worst edge ' + (e.p3.roof ? (e.p3.roof.worst * 1000).toFixed(2) : '?') + ' mm, ' + (e.p3.roof ? e.p3.roof.mass.toFixed(1) + ' of ' + e.p3.roof.bpMass.toFixed(1) : '?') + ' kg');
  ok(plumb < .1, '2 the four posts are plumb: worst ' + plumb.toFixed(4) + ' deg (' + pid + ')');
  const cr = e.cr; console.log('INFO crane ' + JSON.stringify(cr));
  ok(cr.fitted && cr.oldArmOff && Math.abs(cr.fullReach - 2.6) < .01, '2 the crane arm was fitted on the top mount (old arm off), run out to ' + cr.fullReach + ' m');
  ok(e.x.reachBad === 0 && e.x.reachMax <= 2.6 + 1e-3, '2 the arm never reached past 2.6 m: longest ' + e.x.reachMax.toFixed(3) + ' m');
  ok(cr.loadBad === 0 && cr.loadChecks > 100, '2 every load inside the chart 20/16/12/10 kg at 1.0/1.5/2.0/2.6 m (' + cr.loadChecks + ' checks; nearest ' + JSON.stringify(cr.loadMax) + ') ' + cr.loadWhat);
  ok(cr.outWalkBad === 0 && cr.outChecks > 1000, '2 outriggers up whenever the crab walked (' + cr.outChecks + ' checks, ' + cr.outWalkBad + ' bad ' + cr.outWalkWhat + ')');
  ok(cr.outHighBad === 0 && cr.highTicks > 100 && cr.highActs > 5, '2 outriggers down for every high action (' + cr.highActs + ' deployments, ' + cr.highTicks + ' high ticks, ' + cr.outHighBad + ' bad ' + cr.outHighWhat + ')');
  ok(cr.parkBad === 0, '2 high work only within 2.0 m (' + cr.parkBad + ' bad ' + cr.parkWhat + '); highest tool point ' + cr.hiMax.toFixed(2) + ' m');
  ok(e.r.brakeBad === 0 && e.r.brakeChecks > 1000, '2 brake on whenever the drive stopped (' + e.r.brakeChecks + ' checks, ' + e.r.brakeBad + ' bad ' + e.r.brakeWhat + ')');
  ok(e.r.slingBad === 0 && e.r.slingChecks > 100, '2 no sling or hook off a beam or panel that was off its supports (' + e.r.slingChecks + ' checks, ' + e.r.slingBad + ' bad ' + e.r.slingWhat + ')');
  ok(e.r.trials.length === 6 && e.r.trials.every(t => t.mm >= 49 && t.mm <= 60 && t.paused >= 1 && t.anchorsMoved < .002), '2 a 50 mm trial lift and pause for both beams and all four panels: ' + JSON.stringify(e.r.trials.map(t => [t.what, t.mm])));
  ok(e.x.dockAims.length >= 6 && e.x.dockAims.every(v => v <= 15), '2 every dock rear-first: the backward vector at the drive dock within 15 deg ' + JSON.stringify(e.x.dockAims));
  const pl = e.p3.plumb, go = e.p3.guysOff; console.log('INFO plumb ' + JSON.stringify(pl) + ' guys ' + JSON.stringify(go));
  ok(pl.length === 4 && pl.every(r => r.contact && r.tiltDeg < .1 && r.off < .003 && r.bracesIn === 6), '2 the probe lowered to contact on all four post tops, after all six braces: ' + pl.map(r => r.k + ' ' + r.top + ' m').join(', '));
  ok(go.length === 4 && e.p3.guys === 0 && go.every(g => g.bracesIn === 6 && g.plumbDone === 4) && go.every((g, i) => !i || g.at > go[i - 1].at), '2 the four frame guys came off one at a time, only after the braces and the plumb check');
  ok(e.p3.panels.every(x => x.chocked) && e.p3.snatchFixed, '2 each panel chocked before the winch slackened; snatch block fixed before any panel');
  ok(e.r.thru === 0 && e.r.thruChecks > 500, '2 nothing passed through the crab (' + e.r.thruChecks + ' checks, ' + e.r.thru + ' hits ' + e.r.thruWhat + ')');
  ok(e.x.colThru === 0, '2 the crab never went through the collector (' + e.x.colThruWhat + ')');
  ok(e.card && /The stone store is built\./.test(e.say), '2 the end card: "The stone store is built."');
  ok(e.key === SENT, '2 the saved game is the sentinel, byte for byte');
  if (SHOTS) { await p.evaluate(() => { document.getElementById('sb-card').style.display = 'none'; __store3.aim('done', true); }); await shot('finished_store'); }
  const K = await p.evaluate(() => __store3.clamps()); console.log('INFO clamps ' + JSON.stringify({ placed: K.placed, releases: K.releases.length, checks: K.checks, misses: K.misses, where: K.where, line: K.line }));
  ok(K.where.length === 4 && K.where.filter(c => c.at === 'body').length === 2 && K.bodyMeshes.every(Boolean), '2 the kit: the crab\'s two body claws (the model\'s claw_l / claw_r) and two spares: ' + K.where.map(c => c.name + ' ' + c.at).join(', '));
  ok(K.floatBad === 0 && K.releases.length >= 25, '2 no piece let go with nothing holding it: floatBad ' + K.floatBad + ' over ' + K.releases.length + ' let-goes (' + K.floatWhat + ')');
  const missIds = K.misses.map(m => m.split(' ')[0]); console.log('INFO no claw fitted (held by a chock or rode on its screw instead): ' + missIds.join(', '));
  ok(missIds.every(id => K.releases.some(r => r.id === id && r.holder && r.holder !== 'clamp')) && ['sideL', 'sideR', 'railF', 'railR', 'braceLF', 'braceRF', 'rearBraceL', 'rearBraceR'].every(id => !missIds.includes(id)), '2 beams, rails and braces all clamped; where no claw fitted (' + missIds.length + ') the piece was held by its chock or its own screw');
  ok(K.releases.every(r => r.holder), '2 every let-go held by a claw, chock or screw: ' + JSON.stringify(K.releases.reduce((a, r) => (a[r.holder] = (a[r.holder] || 0) + 1, a), {})));
  ok(K.placed >= 14 && K.where.filter(c => c.at !== 'body').every(c => c.uses >= 2), '2 the spares were used: ' + K.placed + ' joints clamped, uses ' + K.where.map(c => c.uses).join('/'));
  ok(K.overlap === 0 && K.checks > 1000, '2 no claw ever overlapped a piece (' + K.checks + ' checks, ' + K.overlap + ' bad ' + K.overlapWhat + ')');
  ok(K.where.every(c => c.at === 'pack' || c.at === 'body') && K.where.filter(c => c.at === 'pack').length === 2, '2 at the end every claw is back in the pack or on the body: ' + K.line);
  ok(kitBad === 0 && ['pack', 'hand', 'joint', 'set'].every(a => kitSeen.has(a)), '2 the claws counted as kit in the step text throughout (' + kitBad + ' bad); places seen: ' + [...kitSeen].join(', '));
  ok(errs.length === 0, '2 zero page errors ' + errs.slice(0, 3).join(' | '));
  await c.close();
}
await browser.close();
console.log((fails ? 'FAILED ' : 'ALL PASS ') + (n - fails) + '/' + n);
process.exit(fails ? 1 : 0);
