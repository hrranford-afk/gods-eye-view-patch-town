/* JETTY BY FITTING (jetty_fit.js, jetty/fit_model.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/jetty-page-test.js [only=1,2,3,4,5]      (slow: allow 15 minutes; one page test at a time)
   1 the plain level link (?game=gift&level=1&q=low, 700x1000): neither jetty file is fetched, nothing of this is in the scene
   2 the demo (?game=gift&level=1&jetty=demo&q=low, 700x1000): every step runs, in order. Sampled every fifth of a second from start to end: the drawn plank is where the model says
     (in stock on the sleepers; held = within a few cm of the claw with the jaws shut; resting or seated = on both bearers at bearer-top height, at the gap the model holds), it never
     jumps, never sinks into the bearers, and is drawn exactly once. The bolts and the blade agree with the model the same way. The second sequence ends refused, unfinished.
   3 a reload mid-way: run until bolt A is tight, save with the demo's hook, reload with &jettyload=1: only "tighten B" (and folding the arm) is done; a corrupt save is refused
   4 the demo at 1180x820 without q=low runs to its end the same way
   5 frame rate and the scene rebuild (see below)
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
const NOISE = /GL Driver|GPU stall|ReadPixels/, f = v => (+v).toFixed(3);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function open(size) {
  const c = await browser.newContext({ viewport: size || { width: 700, height: 1000 } });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  return { p, c, errs, reqs };
}
async function go(p, qs, jetty) {
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && __li.campstart && __li.campstart.rt() && __li.campstart.rt().sim().robots.every((r, i) => __li.campstart.rt().node(i)), null, { timeout: 900000 });
  if (jetty) { await p.waitForFunction(() => window.__jetty && (__jetty.ready() || __jetty.errs().length), null, { timeout: 900000 }); await p.evaluate(() => __jetty.freeze(true)); }
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ORDER = 'set_out,bearers,pick,carry,lower,push_home,insert_blade,take_A,start_A,take_B,start_B,withdraw_blade,tighten_A,tighten_B,stow';
/* run the whole demo in the page, a fifth of a second at a time, and bring back what the model said and what was drawn at every sample */
const sample = p => p.evaluate(() => { const out = []; let guard = 0; const snap = () => { const m = __jetty.model(), d = __jetty.drawn(); return { tag: __jetty.tag(), st: m.where.state, slot: m.where.slot || null, gapM: m.gapMm, count: m.count, audit: m.audit, blade: m.blade, a: m.boltA, b: m.boltB, trav: m.traversable, rem: m.remaining.length, line: m.line, cap: __jetty.caption(), d }; };
  out.push(snap()); while (!__jetty.done() && !__jetty.halted() && guard++ < 4000) { __jetty.run(.2); out.push(snap()); } __jetty.run(1); out.push(snap()); return out; });
function checkRun(tag, S, r) {
  const D0 = S[0].d, BT = D0.bearerTop, PT = D0.plankT, PW = D0.plankW, PL = D0.plankL, BX = D0.bearerX, top = BT + PT;
  ok(S.length > 200 && r.done && !r.halted, tag + ' the demo runs to its end without stopping (' + S.length + ' samples, ' + r.steps + ' script steps)' + (r.halted ? ' HALTED at ' + r.halted + ': ' + JSON.stringify(r.refusal) : ''));
  ok(r.did.join() === ORDER, tag + ' every step is asked of the model once, in order (' + r.did.join(' ') + ')');
  const states = S.map(s => s.st).filter((s, i, a) => i === 0 || a[i - 1] !== s); ok(states.join() === 'stock,held,resting,seated', tag + ' the plank goes stock, held, resting, seated (' + states.join(' ') + ')');
  ok(S.every(s => s.count === 1 && s.d.planksDrawn === 1 && s.d.visible && s.d.inScene), tag + ' at every sample the plank is recorded once and drawn once');
  ok(S.every(s => s.audit === 'ok'), tag + ' at every sample the model passes its audit ' + (S.find(s => s.audit !== 'ok') || {}).audit);
  /* where the model says */
  const stock = S.filter(s => s.st === 'stock'), held = S.filter(s => s.st === 'held'), rest = S.filter(s => s.st === 'resting' || s.st === 'seated');
  ok(stock.length > 10 && stock.every(s => d3(s.d.plank, s.d.stock) < .001), tag + ' in stock: it lies on the sleepers and does not move (' + stock.length + ' samples)');
  const hd = Math.max(...held.map(s => d3(s.d.plank, s.d.clawCentre))); ok(held.length > 20 && hd < .03 && held.every(s => s.d.fold < .05 && (s.d.jaw === 1 || Math.abs(s.d.plank[1] - PT / 2 - BT) < .002)), tag + ' held: it is in the claw at every sample (at most ' + f(hd) + ' m from the claw\'s centre), jaws shut until it is down on the bearers (' + held.length + ' samples)');
  const hb = Math.max(...rest.map(s => Math.abs(s.d.plank[1] - PT / 2 - BT))), span = rest.every(s => s.d.plank[0] - PL / 2 < -BX - .05 && s.d.plank[0] + PL / 2 > BX + .05);
  ok(rest.length > 100 && hb < .002 && span, tag + ' resting and seated: its underside is at bearer-top height (off by at most ' + f(hb) + ' m) and it lies across both bearers (' + rest.length + ' samples)');
  const at = t => S.find(s => s.tag === t), last = t => { const a = S.filter(s => s.tag === t); return a[a.length - 1]; };
  const settled = [at('lowered'), at('pushed'), at('blade_in')].concat(rest.filter(s => /^(bolt_a|bolt_b|blade_out|tight_a|tight_b|fixed|refused|back|end)$/.test(s.tag))), gs = Math.max(...settled.map(s => Math.abs(s.d.gapMm - s.gapM))); ok(gs < .6, tag + ' the drawn gap to the last plank is the gap the model holds, right after each step and from the first bolt on (' + f(gs) + ' mm apart at most; in between, the claw is pushing it)');
  /* nothing jumps, nothing passes through */
  let jump = 0, sink = 1; for (let i = 1; i < S.length; i++) { jump = Math.max(jump, d3(S[i].d.plank, S[i - 1].d.plank)); } for (const s of S) { const p = s.d.plank; if (p[2] > -0.6 && p[2] < 1.0) sink = Math.min(sink, p[1] - PT / 2 - BT); }
  ok(jump < .22, tag + ' the plank never jumps (most it moves in a fifth of a second: ' + f(jump) + ' m)'); ok(sink > -.002, tag + ' over the bearers it is never lower than their tops (' + f(sink) + ' m)');
  const mid = held.filter(s => s.tag === 'carry'); ok(mid.length > 3 && Math.max(...mid.map(s => s.d.plank[1] - PT / 2 - BT)) > .3, tag + ' it is carried well above the bearers and lowered onto them');
  const prevStill = S.every(s => d3(s.d.prev, S[0].d.prev) < 1e-6); ok(prevStill, tag + ' the plank already fixed never moves');
  /* the gap: 60 mm on landing, 20 pushed home, one blade (14) from the blade on */
  ok(Math.abs(at('lowered').d.gapMm - 60) < .5 && Math.abs(at('pushed').d.gapMm - 20) < .5, tag + ' landed a jaw\'s width clear (' + f(at('lowered').d.gapMm) + ' mm), pushed home to ' + f(at('pushed').d.gapMm) + ' mm');
  const after = S.filter(s => /^(blade_in|bolt_a|bolt_b|blade_out|tight_a|tight_b|fixed|refused|back|end)$/.test(s.tag)); ok(after.length > 50 && after.every(s => Math.abs(s.d.gapMm - 14) < .3), tag + ' from the blade on, the gap is one blade (14 mm) and stays so after the blade is out (' + f(last('end').d.gapMm) + ' mm at the end)');
  /* the blade */
  const bi = S.filter(s => s.blade === 'inserted'), bo = S.filter(s => s.blade === 'withdrawn');
  const deep = s => s.d.bladeBottom < top - .02 && s.d.bladeBottom > BT; ok(bi.length > 20 && bi.every(s => Math.abs(s.d.bladeXZ[1] - (s.d.prev[2] + PW / 2 + .007)) < .002 && Math.abs(s.d.bladeXZ[0] + PL / 2 - .04) < .002) && bi.filter(s => /^(blade_in|bolt_a)$/.test(s.tag)).every(deep) && deep(at('bolt_b')), tag + ' while the model says the blade is in, it is drawn between the two planks, down in the gap until both bolts are started (' + bi.length + ' samples)');
  ok(bo.length > 10 && bo[0].d.bladeBottom > top + .05 && bo.every(s => s.d.bladeBottom > top + .004 || s.d.bladeXZ[0] < -PL / 2 - .05), tag + ' once withdrawn it is drawn clear above the planks (' + f(bo[0].d.bladeBottom - top) + ' m), then away off their end on its way home');
  ok(S.filter(s => s.blade === 'holder' && s.st !== 'resting').every(s => s.d.bladeXZ[0] < -PL / 2 - .3), tag + ' in its holder it is on the roller, nowhere near the gap');
  /* the bolts: each is one drawn thing, in the tray, in the driver or in its hole, where the model says */
  const ids = Object.keys(S[0].d.bolts).filter(k => /^bolt-\d+$/.test(k)); ok(ids.length === 2 && S.every(s => Object.keys(s.d.bolts).length === 4), tag + ' two loose bolts (and the two of the fixed plank), each drawn once at every sample');
  let bj = 0, drv = 0, okAt = true, proudOk = true; for (let i = 0; i < S.length; i++) for (const id of ids) { const b = S[i].d.bolts[id]; if (i) bj = Math.max(bj, d3(b.pos, S[i - 1].d.bolts[id].pos)); const m = b.model;
    if (m === 'driver') { drv++; if (d3(b.pos, [S[i].d.sock[0], S[i].d.sock[1] - .006, S[i].d.sock[2]]) > .03) okAt = false; } else if (m === 'tray') { if (d3(b.pos, S[0].d.bolts[id].pos) > 1e-6) okAt = false; } else { if (!/^plank:plank-knot:[AB] (started|tight)$/.test(m)) okAt = false; if (/tight/.test(m) ? Math.abs(b.proudMm) > 1.5 : (b.proudMm < -.5 || b.proudMm > 41)) proudOk = false; if (Math.abs(Math.abs(b.pos[0] - S[i].d.plank[0]) - BX) > .002 || Math.abs(b.pos[2] - S[i].d.plank[2]) > .002) okAt = false; } }
  ok(okAt && drv > 10, tag + ' a bolt in the tray stays in the tray; in the driver it is under the socket; in a hole it is over the bearer in the plank (' + drv + ' samples in the driver)');
  ok(proudOk, tag + ' a started bolt stands proud (40 mm down to 0 as it is turned); a tight one is down flush'); ok(bj < .2, tag + ' no bolt ever jumps (' + f(bj) + ' m at most)');
  const ba = at('bolt_a'), bb = at('bolt_b'), tb = last('tight_b'); ok(ba.a === 'started' && ba.b === 'tray' && bb.a === 'started' && bb.b === 'started' && bb.blade === 'inserted', tag + ' bolt A is started first, then B, with the blade still in');
  const pr = s => ids.map(id => s.d.bolts[id].proudMm); ok(pr(bb).every(v => Math.abs(v - 40) < 1) && pr(tb).every(v => Math.abs(v) < 1.5), tag + ' started they stand 40 mm proud; tight they are flush (' + pr(tb).map(f).join(', ') + ' mm)');
  ok(at('tight_a').a === 'tight' && at('tight_a').b === 'started' && !at('tight_a').trav && tb.trav && S.filter(s => s.trav).every(s => s.a === 'tight' && s.b === 'tight' && s.st === 'seated'), tag + ' it is walkable only once both bolts are tight');
  /* the unfinished ending */
  const e = S[S.length - 1]; ok(r.refusal && r.refusal.why === 'out_of_planks' && /stops here/.test(e.cap) && /bearer ends stay bare/.test(e.cap), tag + ' the second sequence: the pick is refused (' + (r.refusal && r.refusal.why) + ') and the caption says so: "' + e.cap + '"');
  ok(r.unf && r.unf.open.join() === 'd3,d4' && r.unf.stock === 0 && e.d.fold === 1 && d3(e.d.plank, tb.d.plank) < 1e-6 && e.st === 'seated', tag + ' two places stay open, the arm is folded away empty, the fitted plank has not moved');
  ok(/^Plank: seated, gap 14 mm, safe to walk on\. Blade: in its holder\. Bolts: A tight, B tight\.$/.test(e.line) && /^Plank: in stock/.test(S[0].line) && /held in the claw/.test(held[0].line), tag + ' the one-line readout follows the state: "' + e.line + '"');
  ok(S.filter(s => s.cap).map(s => s.cap).filter((c, i, a) => a.indexOf(c) === i).length >= 14, tag + ' there is a caption for each step');
  ok(r.rep.tris > 500 && r.rep.tris < 8000 && r.errs.length === 0, tag + ' ' + r.rep.added + ' nodes, ' + r.rep.tris + ' triangles added (limit 8000); no errors inside the demo ' + r.errs.join(' | ') + (r.notes.length ? ' (notes: ' + r.notes.join('; ') + ')' : ''));
}
const result = p => p.evaluate(() => ({ done: __jetty.done(), halted: __jetty.halted(), refusal: __jetty.refusal(), did: __jetty.did(), steps: __jetty.steps(), errs: __jetty.errs(), notes: __jetty.notes(), rep: __jetty.report(), unf: __jetty.model().unfinished, robot: __jetty.robot }));

if (want(1)) {
  const { p, c, errs, reqs } = await open(); await go(p, '?game=gift&level=1&q=low'); await frames(p, 3);
  const r = await p.evaluate(() => { let n = 0, sc = __li.campstart.rt().node(0); while (sc.parent) sc = sc.parent; sc.traverse(o => { if (/^jetty_/.test(o.name)) n++; }); return { n, j: typeof window.__jetty, model: typeof window.LI_JETTY_FIT_MODEL, hook: typeof window.LI_JETTY_FIT, road: typeof window.LI_ROAD, cap: !!document.getElementById('jetty-cap') }; });
  ok(r.n === 0 && !r.cap, '1 the plain link: nothing of the jetty demo is in the scene (' + r.n + ' nodes)');
  ok(r.j === 'undefined' && r.model === 'undefined' && r.hook === 'undefined' && r.road === 'undefined' && !reqs.some(u => /jetty_fit\.js|fit_model\.js|jetty\//.test(u)), '1 neither jetty file is fetched on the plain link, and the frame slot it borrows is untouched');
  ok(errs.length === 0, '1 zero console errors ' + errs.slice(0, 2).join(' | ')); await c.close();
}
if (want(2)) {
  const { p, c, errs, reqs } = await open(); await go(p, '?game=gift&level=1&jetty=demo&q=low', true);
  ok(reqs.some(u => /jetty\/fit_model\.js/.test(u)) && reqs.some(u => /jetty_fit\.js/.test(u)) && reqs.some(u => /custody\/custody\.js/.test(u)) && !reqs.some(u => /crew\.js/.test(u)), '2 the demo loads the model, the page layer and the custody ledger, and runs without the crew');
  const S = await sample(p), r = await result(p); ok(r.robot === 'roller', '2 the fitting robot is the low tier\'s roller'); checkRun('2', S, r);
  await p.evaluate(() => __jetty.freeze(false)); await frames(p, 4); const e2 = await p.evaluate(() => __jetty.errs()); ok(errs.length === 0 && e2.length === 0, '2 zero console errors ' + errs.concat(e2).slice(0, 2).join(' | ')); await c.close();
}
if (want(3)) {
  const { p, c, errs } = await open(); await go(p, '?game=gift&level=1&jetty=demo&q=low', true);
  const a = await p.evaluate(() => { __jetty.clearSave(); const hit = __jetty.runTo('tight_a'); __jetty.run(.2); const m = __jetty.model(), d = __jetty.drawn(), n = __jetty.save(); return { hit, m, d, n, did: __jetty.did() }; });
  ok(a.hit && a.m.boltA === 'tight' && a.m.boltB === 'started' && a.m.remaining.join() === 'tighten_B' && a.n > 500, '3 interrupted after the first bolt is tight: saved (' + a.n + ' characters), only tighten_B remains');
  await go(p, '?game=gift&level=1&jetty=demo&q=low&jettyload=1', true);
  const b = await p.evaluate(() => ({ loaded: __jetty.loaded(), m: __jetty.model(), d: __jetty.drawn(), did: __jetty.did(), notes: __jetty.notes(), line: __jetty.countLine() || __jetty.model().line }));
  ok(b.loaded && b.did.length === 0 && b.m.where.state === 'resting' && b.m.where.slot === 'd2' && b.m.remaining.join() === 'tighten_B' && b.m.count === 1 && b.m.audit === 'ok', '3 after the reload the model is where it was: resting at d2, one step left (' + b.m.remaining.join() + '), recorded once');
  const ids = ['bolt-1', 'bolt-2'], pr = d => ids.map(id => d.bolts[id].proudMm);
  ok(d3(b.d.plank, a.d.plank) < 1e-4 && b.d.planksDrawn === 1 && Math.abs(b.d.gapMm - 14) < .3 && Math.abs(b.d.plank[1] - b.d.plankT / 2 - b.d.bearerTop) < .002, '3 and so is the drawing: the plank is on the bearers where it was left (' + f(d3(b.d.plank, a.d.plank)) + ' m off), drawn once, gap ' + f(b.d.gapMm) + ' mm');
  ok(Math.abs(pr(b.d)[0]) < 1.5 && Math.abs(pr(b.d)[1] - 40) < 1 && b.d.bladeXZ[0] < -b.d.plankL / 2 - .3 && b.d.fold === 1, '3 bolt A is drawn tight, bolt B started (' + pr(b.d).map(f).join(', ') + ' mm proud), the blade out, the arm folded');
  const S = await p.evaluate(() => { const out = []; let g = 0; while (!__jetty.done() && !__jetty.halted() && g++ < 3000) { __jetty.run(.2); const m = __jetty.model(), d = __jetty.drawn(); out.push({ st: m.where.state, plank: d.plank, n: d.planksDrawn, count: m.count, a: d.bolts['bolt-1'].proudMm, b: d.bolts['bolt-2'].proudMm, audit: m.audit }); } return out; }), r = await result(p);
  ok(r.done && !r.halted && r.did.join() === 'tighten_B,stow', '3 the demo goes on and does only what was left: ' + r.did.join(', '));
  ok(S.every(s => d3(s.plank, a.d.plank) < 1e-4 && s.n === 1 && s.count === 1 && s.audit === 'ok' && Math.abs(s.a) < 1.5) && Math.abs(S[S.length - 1].b) < 1.5, '3 the plank and bolt A are not touched again; bolt B ends flush; the plank exists once throughout');
  const e = await p.evaluate(() => __jetty.model()); ok(e.traversable && e.where.state === 'seated' && e.log.join() === ORDER, '3 the plank ends seated and walkable, and the model\'s log is one whole job with no step twice (' + e.log.length + ' lines)');
  ok(r.refusal && r.refusal.why === 'out_of_planks' && r.errs.length === 0, '3 then the same unfinished ending');
  /* a corrupt save is refused and the demo starts clean */
  await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('li_jetty_fit_demo_v1')); t.custody.items.push({ id: 'plank-knot', kind: 'plank', mass: 13.4, place: 'yard_bay' }); localStorage.setItem('li_jetty_fit_demo_v1', JSON.stringify(t)); });
  await go(p, '?game=gift&level=1&jetty=demo&q=low&jettyload=1', true);
  const k = await p.evaluate(() => ({ loaded: __jetty.loaded(), notes: __jetty.notes(), m: __jetty.model(), d: __jetty.drawn(), errs: __jetty.errs() }));
  ok(!k.loaded && k.notes.some(t => /refused/.test(t)) && k.m.where.state === 'stock' && k.d.planksDrawn === 1 && k.m.count === 1, '3 a save with the plank in two places is refused ("' + (k.notes[0] || '').slice(0, 90) + '") and the demo starts clean, one plank in stock');
  await p.evaluate(() => { __jetty.clearSave(); __jetty.freeze(false); }); await frames(p, 4); ok(errs.length === 0 && k.errs.length === 0, '3 zero console errors ' + errs.concat(k.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(4)) {
  const { p, c, errs } = await open({ width: 1180, height: 820 }); await go(p, '?game=gift&level=1&jetty=demo', true);
  const S = await sample(p), r = await result(p); checkRun('4', S, r);
  await p.evaluate(() => __jetty.freeze(false)); await frames(p, 4); const e2 = await p.evaluate(() => __jetty.errs()); ok(errs.length === 0 && e2.length === 0, '4 zero console errors ' + errs.concat(e2).slice(0, 2).join(' | ')); await c.close();
}
/* 5 FRAME RATE AND THE SCENE REBUILD (the device fault of 5 December, see road.js: on a real device the page's automatic quality step rebuilds the scene a few seconds in, and every robot
     gets a new node). The demo is stepped by a fixed dt: 1/120, 1/60, 1/10 and 1/2 s; in two runs the roller's node is thrown off and turned before EVERY step. Each run reaches "bolts tight"
     and then "unfinished"; the marked plank is drawn once and counted once at every sample; plank, both bearers, tray and claw stay inside the frame (within 0.92 of the half-screen);
     the demo-seconds to "bolts tight" and to the end are within 10 per cent of the 1/60 run. Then the quality is changed by hand in the middle of the carry, with the blade in, and between the
     two bolts: boom and blade arm stand on the roller's new node, the model is untouched, the demo runs on to its end. */
async function rate(qs, size, dt, jolt) {
  const { p, c, errs } = await open(size); await go(p, qs, true); await frames(p, 3);
  const r = await p.evaluate(a => { let t = 0, worst = 0, where = '', once = true, tight = null; const n = Math.max(1, Math.round(.2 / a.dt));
    while (t < 400 && !__jetty.done() && !__jetty.halted()) { __jetty.step(a.dt, n, a.jolt); t += a.dt * n; const tg = __jetty.tag(), m = __jetty.model(), d = __jetty.drawn(); if (d.planksDrawn !== 1 || m.count !== 1 || !d.inScene || !d.visible || m.audit !== 'ok') once = false;
      if (tg === 'tight_b' && !tight) tight = { a: m.boltA, b: m.boltB, where: m.where.state, walk: m.traversable };
      const o = __jetty.onscreen(); if (o) for (const k in o) if (k !== 'worst') { const mx = Math.max(Math.abs(o[k][0]), Math.abs(o[k][1])); if (mx > worst) { worst = mx; where = tg + ' ' + k; } } }
    return { T: __jetty.times(), worst, where, once, tight, done: __jetty.done(), halted: __jetty.halted(), unf: __jetty.model().unfinished, drift: __jetty.drift(), errs: __jetty.errs() }; }, { dt, jolt });
  const name = '5 ' + size.width + 'x' + size.height + (/q=low/.test(qs) ? ' q=low' : '') + ' dt ' + (dt < .05 ? '1/' + Math.round(1 / dt) : dt) + (jolt ? ' (node thrown before every step)' : '');
  ok(r.tight && r.tight.a === 'tight' && r.tight.b === 'tight' && r.tight.where === 'seated', name + ': reaches "bolts tight" with the plank seated (' + f(r.T.tight_b || 0) + ' demo-seconds)');
  ok(r.done && !r.halted && r.unf && r.T.end !== undefined, name + ': then ends unfinished (' + f(r.T.end || 0) + ' demo-seconds)');
  ok(r.once, name + ': the plank is drawn once, counted once and the audit is clean at every sample');
  ok(r.worst <= .92, name + ': plank, bearers, tray and claw stay in the frame (worst ' + f(r.worst) + ' of the half-screen, ' + r.where + ')');
  ok(errs.length === 0 && r.errs.length === 0, name + ': zero console errors ' + errs.concat(r.errs).slice(0, 2).join(' | '));
  if (jolt) ok(r.drift > 5, name + ': the test did throw the node (' + f(r.drift) + ' m seen)');
  await c.close(); return r.T;
}
if (want(5)) { const D0 = '?game=gift&level=1&jetty=demo', ipad = { width: 698, height: 890 };
  const ref = await rate(D0, ipad, 1 / 60, 0), runs = [await rate(D0, ipad, 1 / 120, 2), await rate(D0, { width: 1180, height: 820 }, .1, 0), await rate(D0, ipad, .5, 2), await rate(D0 + '&q=low', { width: 700, height: 1000 }, 1 / 60, 0)];
  const far = runs.map(x => Math.max(Math.abs(x.tight_b - ref.tight_b) / ref.tight_b, Math.abs(x.end - ref.end) / ref.end)); ok(far.every(x => x <= .1), '5 the same demo-seconds at 1/120, 1/10, 1/2 and 1/60 s a step: "bolts tight" and the end differ by ' + far.map(x => (x * 100).toFixed(1) + '%').join(', ') + ' from the 1/60 run (limit 10%)');
  { const { p, c, errs } = await open(ipad); await go(p, D0, true); await frames(p, 3);
    const to = (tag, extra) => p.evaluate(a => { let t = 0; while (t < 400 && __jetty.tag() !== a.tag && !__jetty.done() && !__jetty.halted()) { __jetty.step(1 / 60, 6); t += .1; } __jetty.step(1 / 60, Math.round(a.extra * 60)); return __jetty.tag(); }, { tag, extra });
    const snap = () => p.evaluate(() => ({ m: __jetty.model(), d: __jetty.drawn(), did: __jetty.did().join(), rb: __jetty.rebound(), on: __jetty.onNode(), scr: __jetty.onscreen(), errs: __jetty.errs(), rep: __jetty.report() }));
    const change = async q => { const a = await snap(); await p.evaluate(x => __li.setQuality(x), q); await frames(p, 4); const b = await snap(); return { a, b }; };
    const same = (x, what) => { const a = x.a, b = x.b; ok(b.rb > a.rb && b.on.same && b.on.inScene && b.on.world && b.on.mount < .01 && b.on.shoulder < .01, '5 ' + what + ': the scene was rebuilt; boom and blade arm stand on the roller\'s new node (' + f(b.on.mount) + ' m, ' + f(b.on.shoulder) + ' m off their mounts)');
      ok(JSON.stringify(a.m) === JSON.stringify(b.m) && a.did === b.did && b.d.planksDrawn === 1 && b.d.inScene && b.d.visible && d3(a.d.plank, b.d.plank) < .002 && d3(a.d.prev, b.d.prev) < 1e-6 && a.rep.added === b.rep.added && b.scr.worst <= .92 && b.errs.length === 0, '5 ' + what + ': the model is untouched, the plank is drawn once where it was (' + f(d3(a.d.plank, b.d.plank)) + ' m), bearers and tray stay put, all in the frame, no error'); };
    await to('carry', .6); const x1 = await change('low'); same(x1, 'quality changed in the middle of the carry'); ok(x1.b.m.where.state === 'held' && Math.abs(x1.b.d.clawCentre[1] - x1.b.d.plank[1]) < .01 && x1.b.d.jaw > .99, '5 mid-carry: the plank is still held in the shut claw');
    await to('blade_in', .5); const x2 = await change('high'); same(x2, 'changed again with the blade in'); ok(x2.b.m.blade === 'inserted' && x2.b.d.bladeBottom < x2.b.d.bearerTop + x2.b.d.plankT - .02, '5 blade in: the blade is still down in the gap');
    await to('bolt_a', .4); const x3 = await change('low'); same(x3, 'changed a third time between the two bolts'); ok(x3.b.m.boltA === 'started' && x3.b.m.blade === 'inserted', '5 between the bolts: bolt A started, blade in');
    await to('tight_b', .5); const t = await snap(); ok(t.m.boltA === 'tight' && t.m.boltB === 'tight' && t.m.where.state === 'seated' && Math.abs(t.d.gapMm - 14) < 1.5, '5 after three rebuilds it reaches "bolts tight": gap ' + f(t.d.gapMm) + ' mm');
    await to('end', .5); const e = await p.evaluate(() => ({ done: __jetty.done(), halted: __jetty.halted(), m: __jetty.model(), d: __jetty.drawn(), errs: __jetty.errs() }));
    ok(e.done && !e.halted && e.m.unfinished && e.m.count === 1 && e.d.planksDrawn === 1 && e.m.audit === 'ok' && e.errs.length === 0 && errs.length === 0, '5 and then "unfinished": one plank, clean audit, zero console errors ' + e.errs.concat(errs).slice(0, 2).join(' | ')); await c.close(); } }
await browser.close();
console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
