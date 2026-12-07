/* THE STONE BIN page test (store_build.js, ?game=gift&level=1&store=1; rules atlas/blueprints/B1_Stone_Bin.json). Headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/store-page-test.js [only=1,2] [shots=1]      (slow: allow 20 minutes; one page test at a time, long ones with nohup)
   1 the plain level link fetches no store file and has nothing of the store; &store=1 with &bench=1 does not load store_build.js
   2 ?game=gift&level=1&store=1 at 698x890 (an iPad upright), touch, a sentinel in li.gift.day1 BEFORE the page loads: the blueprint text on the page is the JSON byte for byte; the panel ("Build the stone bin",
     "Look at the work") is on the screen; the bin's work area and the new workbench keep 0.6 m from every scene object's box; the button is TAPPED (a real touch tap); work starts within 15 s; the build is
     run on in small steps and at every small step: the drawn installed pieces are exactly the 'installs' of the finished steps, each drawn once; the step text goes 1..11 in order; at every change of the
     installed set each installed piece's drawn centre is within 5 mm of the blueprint; nothing moves more than 6 cm between two small steps; at the end 24 of 24 in place, the shelf staged, 4 offcuts
     of the cutting list's lengths, the stones counted out of the tray into the bin; the saved game is the sentinel byte for byte; zero page errors.
   shots=1 also writes start, middle and end pictures to shots/store/s1/ (698x890). */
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
const SENT = '{"sentinel":"store-page-test","do":"not touch"}';
const BPTXT = fs.readFileSync(path.join(ROOT, 'atlas/blueprints/B1_Stone_Bin.json'), 'utf8'), BPJ = JSON.parse(BPTXT);
const SHOTDIR = path.join(ROOT, 'shots/store/s1');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
async function ctx(sentinel) {
  const c = await browser.newContext({ viewport: { width: 698, height: 890 }, hasTouch: true });
  if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  if (sentinel) await c.addInitScript(s => { try { if (localStorage.getItem('li.gift.day1') === null) localStorage.setItem('li.gift.day1', s); } catch (e) { } }, SENT);
  return c;
}
async function open(c, qs, store) {
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (store) await p.waitForFunction(() => window.__store && (__store.failed() || (__store.ready() && __store.crab().ready && __store.collector().ready)), null, { timeout: 900000 });
  return { p, errs, reqs };
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
const RF = /store_build\.js|bin_blueprint\.js/;
async function shot(p, name, view) { if (!SHOTS) return; fs.mkdirSync(SHOTDIR, { recursive: true }); await p.evaluate(v => __store.aim(v, true), view); await p.waitForTimeout(3500); await frames(p, 4); await p.screenshot({ path: path.join(SHOTDIR, name + '.png') }); console.log('INFO picture ' + name + '.png (' + view + ')'); }

if (want(1)) {
  { const c = await ctx(false), { p, errs, reqs } = await open(c, '?game=gift&level=1&q=low', false);
    const r = await p.evaluate(() => ({ api: typeof window.__store, bp: typeof window.LI_STORE_BP_TEXT, panel: !!document.getElementById('sb-panel') }));
    ok(!reqs.some(u => RF.test(u) || /dev_start\.js/.test(u)), '1 the plain level link fetches no store file ' + reqs.filter(u => RF.test(u)).join(','));
    ok(r.api === 'undefined' && r.bp === 'undefined' && !r.panel && errs.length === 0, '1 nothing of the store is on the plain page, no page errors ' + JSON.stringify(r) + errs.join('|'));
    await c.close(); }
  { const c = await ctx(false), p = await c.newPage(), reqs = []; p.on('request', r => reqs.push(r.url()));
    await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&store=1&bench=1'); await p.waitForTimeout(4000);
    ok(!reqs.some(u => RF.test(u)) && await p.evaluate(() => typeof window.__store === 'undefined'), '1 &store=1 together with &bench=1 does not load the store page'); await c.close(); }
}

if (want(2)) {
  const c = await ctx(true), { p, errs } = await open(c, '?game=gift&level=1&store=1', true);
  const a = await p.evaluate(() => { const r = id => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom, show: getComputedStyle(e).display !== 'none' && b.width > 0, fs: parseFloat(getComputedStyle(e).fontSize), text: e.textContent }; };
    return { failed: __store.failed(), errs: __store.errs(), W: innerWidth, H: innerHeight, panel: r('sb-panel'), go: r('sb-go'), look: r('sb-look'), say: r('sb-say'), count: __store.countLine(), bpText: window.LI_STORE_BP_TEXT, key: localStorage.getItem('li.gift.day1'), crab: __store.crab(), hint: (() => { const h = document.getElementById('gd-hint'); return !!h && getComputedStyle(h).display !== 'none'; })() }; });
  ok(!a.failed, '2 the store page is ready (' + a.failed + ' ' + a.errs.join('|') + ')');
  ok(a.bpText === BPTXT, '2 the blueprint text on the page is atlas/blueprints/B1_Stone_Bin.json, byte for byte');
  ok(a.go.show && a.go.h >= 44 && a.go.w >= 200 && /Build the stone bin/.test(a.go.text) && a.look.show && /Look at the work/.test(a.look.text) && a.panel.x >= 0 && a.panel.r <= a.W && a.panel.b <= a.H && a.say.fs >= 15, '2 the panel: "' + a.go.text + '" ' + Math.round(a.go.w) + 'x' + Math.round(a.go.h) + ' px and "' + a.look.text + '", on the screen');
  ok(!a.hint, '2 no first-day tutorial hint is showing');
  ok(a.key === SENT, '2 before the tap the saved game is untouched');
  ok(a.crab.ready && a.crab.inScene && /Bin 0 of 24 pieces in place \(0 of 25 made\)/.test(a.count), '2 a crab is in the scene; "' + a.count + '"');
  const cl = await p.evaluate(() => { const c = __store.clash(); return { n: c.n, bad: c.bad, minGap: c.minGap, distBench: c.distBench, benchGap: c.benchGap, site: __store.site() }; });
  ok(cl.n > 20 && cl.bad.length === 0 && cl.minGap >= .6 && cl.benchGap >= .6, '2 nothing overlaps: the bin work area keeps ' + cl.minGap.toFixed(2) + ' m from the nearest of ' + cl.n + ' scene objects and ' + (cl.benchGap || 0).toFixed(2) + ' m from the new workbench (0.6 wanted) ' + cl.bad.slice(0, 3).join(', '));
  ok(cl.distBench > 2 && cl.distBench < 20, '2 the bin is near the crab\'s workbench: ' + cl.distBench.toFixed(1) + ' m');
  await shot(p, 'start', 'workshop');
  /* the real touch tap */
  await p.tap('#sb-go'); await p.waitForFunction(() => __store.started(), null, { timeout: 60000 }); await p.evaluate(() => __store.resetJump());
  await p.waitForFunction(() => __store.tapInfo().moveAt, null, { timeout: 60000 });
  const ti = await p.evaluate(() => ({ t: __store.tapInfo(), music: __store.music() })); ok(ti.t.firstMoveMs !== null && ti.t.firstMoveMs < 15000, '2 work starts ' + Math.round(ti.t.firstMoveMs) + ' ms after the tap (limit 15000)');
  ok(ti.music, '2 the owner\'s music player started on the tap');
  const INST = {}; for (const st of BPJ.steps) INST[st.n] = st.installs; const CEN = {}; for (const pc of BPJ.pieces) CEN[pc.id] = pc.centre_m;
  const expect = k => { const o = []; for (let s = 1; s <= k; s++) o.push(...INST[s]); return o.sort().join(','); };
  let mism = 0, mWhat = '', ruleBad = [], twice = 0, twiceWhat = '', seq = [], centreBad = [], lastSet = '', checked = 0, maxJump = 0, jWhat = '', midShot = false, uiBad = 0, fin = false;
  for (let it = 0; it < 4000 && !fin; it++) {
    const r = await p.evaluate(() => { const o = { mism: 0, nos: [], twice: 0 };
      for (let i = 0; i < 90 && !__store.finished() && !__store.failed(); i++) { __store.step(1 / 30, 1);
        const di = __store.drawnInstalled().slice().sort().join(), mi = __store.installed().slice().sort().join(); if (di !== mi) { o.mism++; o.mWhat = di + ' / ' + mi; }
        const dc = __store.drawnCount(); for (const id of __store.installed()) if (dc[id] !== 1) { o.twice++; o.twiceWhat = id + ' x' + dc[id]; }
        const m = /^Step (\d+) of 11/.exec(__store.say()); const no = m ? +m[1] : 0; if (!o.nos.length || o.nos[o.nos.length - 1] !== no) o.nos.push(no);
        if (!o.sets) o.sets = []; if (!o.sets.length || o.sets[o.sets.length - 1].mi !== mi) o.sets.push({ mi, done: __store.doneSteps() }); }
      o.fin = __store.finished(); o.fail = __store.failed(); o.d = __store.drawn(); o.inst = __store.installed(); o.jump = __store.jump(); o.ui = __store.uiText(); o.say = __store.say(); o.count = __store.countLine(); o.ref = __store.refusal(); o.done = __store.doneSteps(); return o; });
    mism += r.mism; if (r.mWhat) mWhat = r.mWhat; twice += r.twice; if (r.twiceWhat) twiceWhat = r.twiceWhat; if (r.jump.max > maxJump) { maxJump = r.jump.max; jWhat = r.jump.what; }
    for (const no of r.nos) if (no && seq[seq.length - 1] !== no) seq.push(no);
    for (const s of r.sets) if (s.mi.split(',').filter(Boolean).sort().join(',') !== expect(s.done)) ruleBad.push('after step ' + s.done + ': ' + s.mi);
    const key = r.inst.slice().sort().join(',');
    if (key !== lastSet) { lastSet = key; checked++; for (const id of r.inst) { const d = r.d[id], c0 = CEN[id]; if (!d || !d.centre || !d.inScene) { centreBad.push(id + ' (not drawn)'); continue; } const e = Math.hypot(d.centre[0] - c0[0], d.centre[1] - c0[1], d.centre[2] - c0[2]); if (e > .005) centreBad.push(id + ' ' + (e * 1000).toFixed(1) + ' mm'); } }
    if (r.ui.say !== r.say && r.ui.say && it % 7 === 0) uiBad++;
    if (r.ref || r.fail) { ok(false, '2 the build stopped: ' + JSON.stringify(r.ref) + ' ' + r.fail); break; }
    if (!midShot && r.done >= 8) { midShot = true; await shot(p, 'middle', 'bin'); await p.evaluate(() => __store.resetJump()); }
    await frames(p, 1); fin = r.fin;
  }
  const e = await p.evaluate(() => ({ st: __store.states(), inst: __store.installed().length, off: __store.offcuts(), stones: __store.stones(), say: __store.say(), count: __store.countLine(), key: localStorage.getItem('li.gift.day1'), errs: __store.errs(), tools: __store.tools(), log: __store.log(), cuts: __store.cuts(), sim: __store.simT() }));
  ok(seq.join(',') === Array.from({ length: 11 }, (_, i) => i + 1).join(','), '2 the step text goes 1..11 in order: ' + seq.join(','));
  ok(mism === 0, '2 the drawn installed pieces always equal the installed list (mismatches ' + mism + ' ' + mWhat + ')');
  ok(ruleBad.length === 0, '2 at every small step the installed pieces are exactly the blueprint steps\' installs, in step order ' + ruleBad.slice(0, 3).join(' | '));
  ok(twice === 0, '2 every installed piece is drawn exactly once (' + twice + ' bad ' + twiceWhat + ')');
  ok(checked >= 10 && centreBad.length === 0, '2 each installed piece\'s drawn centre is within 5 mm of the blueprint at all ' + checked + ' changes of the set ' + centreBad.slice(0, 5).join(', '));
  ok(maxJump < .06, '2 no piece, tool or robot moved more than 6 cm between two small steps (max ' + (maxJump * 100).toFixed(1) + ' cm, ' + jWhat + ')');
  const offL = e.off.filter(o => o.inScene).map(o => +o.L.toFixed(3)).sort((x, y) => x - y), wantL = BPJ.cutting.map(c => +c.offcut_LWT[0].toFixed(3)).sort((x, y) => x - y);
  ok(offL.join(',') === wantL.join(','), '2 the offcuts in the scene are the cutting list\'s: ' + offL.join(', ') + ' (' + wantL.join(', ') + ')');
  ok(fin && e.inst === 24 && e.st.shelf === 'staged' && Object.keys(e.st).length === 25 && Object.entries(e.st).every(([k, v]) => k === 'shelf' || v === 'installed') && /The stone bin is built/.test(e.say) && /Bin 24 of 24 pieces in place \(25 of 25 made\); shelf staged\./.test(e.count), '2 the end: "' + e.say + '" / "' + e.count + '"');
  ok(e.stones.tray === 0 && e.stones.bin === e.stones.total && e.stones.total > 0, '2 the stones: ' + e.stones.total + ' kg out of the tray, ' + e.stones.bin + ' kg in the bin');
  ok(e.key === SENT, '2 the saved game li.gift.day1 is byte for byte the sentinel');
  ok(errs.length === 0 && e.errs.length === 0, '2 no page errors: ' + errs.concat(e.errs).slice(0, 3).join(' | '));
  console.log('INFO sim clock to the end ' + e.sim.toFixed(0) + ' s (real time at the default rate 2.2: about ' + (e.sim / 2.2).toFixed(0) + ' s); cuts ' + e.cuts + '; tools ' + JSON.stringify(e.tools) + '; ui mismatch samples ' + uiBad);
  await shot(p, 'end', 'site');
  await c.close();
}
await browser.close();
console.log(n + ' checks, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
