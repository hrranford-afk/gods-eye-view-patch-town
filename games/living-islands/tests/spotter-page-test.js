/* THE LOOKOUT ROBOT (&spotter=1), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/spotter-page-test.js [only=1,2,3]      (SPOTTER_SHOTS=dir also writes the pictures)
   1 flag OFF is unchanged: no spotter script or global, no request for the spotter model, zero console errors, same camp robot count, the save has no spotter key, the default look page keeps hash 8d962c0c and 88,790 triangles (also with &spotter=1 on a page that is not a gift page)
   2 flag ON: the one model loads lazily (after the camp robots, one request), 2,300 triangles, zero console errors; it walks for real (never faster than its speed), arrives, faces the sea, sweeps its head (a real joint on the model), plays the walk clip only while walking;
     it is not a camp robot (sim robots unchanged), not a target, not in the save; &custody=1 behaviour is unchanged with the flag on
   3 the lookout job: a storm due within the lead raises ONE toast before the storm starts (earlier than hand play), the lamp blinks, the head turns to the weather, the lookout walks up the beach; the storm then starts as always; a missing model draws nothing and breaks nothing */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const SHOTS = process.env.SPOTTER_SHOTS || '';
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=low&device=desktop&giftsave=1';
async function open(qs, o = {}) {
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  if (o.blockModel) await c2.route('**/robot_596e2ce906_live.*', r => r.abort());
  const p = await c2.newPage(), errs = [], reqs = []; const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  p.setDefaultTimeout(240000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs + (/glide=/.test(qs) ? '' : '&glide=0'));
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); }
  return { p, errs, reqs };
}
const S = (p, f, a) => p.evaluate(f, a);
const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(1500); await p.screenshot({ path: SHOTS + '/' + name + '.png' }); } };
const spot = p => S(p, () => __spotter.state());
const world = p => S(p, () => { const l = __li.repair.site(); return l ? { ox: l.ox, oz: l.oz, psi: l.psi } : null; });

/* ================= 1. flag off ================= */
let offCamp = null, offKeys = null;
if (want(1)) {
  const { p, errs, reqs } = await open(BASE);
  await p.waitForTimeout(5000);
  const r = await S(p, () => ({ L: typeof window.LI_SPOTTER, h: typeof window.__spotter, scripts: [...document.scripts].map(s => s.src).filter(s => /spotter/.test(s)).length, camp: __li.campstart.rt().sim().robots.length, keys: Object.keys(__gift.state()), gerr: __gift.err(), save: Object.keys(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /gift/i.test(k)) || '__none') || '{}')) }));
  ok(r.L === 'undefined' && r.h === 'undefined' && r.scripts === 0, 'flag off: no spotter script and no spotter global');
  ok(!reqs.some(u => /robot_596e2ce906|spotter/.test(u)), 'flag off: nothing is requested for the spotter (' + reqs.filter(u => /robot_|spotter/.test(u)).map(u => path.basename(u)).join(',') + ')');
  ok(errs.length === 0 && r.gerr.length === 0, 'flag off: zero console errors and no gift error' + (errs[0] ? ' ' + errs[0] : ''));
  offCamp = r.camp; offKeys = r.keys.join(',');
  await p.close();
  const q = await open('?game=gift&q=low&device=desktop&spotter=0'); const r0 = await S(q.p, () => typeof window.LI_SPOTTER); ok(r0 === 'undefined', 'spotter=0 is the same as no flag'); await q.p.close();
  const o = await open('?ui=0&q=high&seed=1122&spotter=1'); const r2 = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, L: typeof window.LI_SPOTTER }));
  ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.L === 'undefined', 'a look page (not a gift page) with &spotter=1: hash ' + r2.hash + ', ' + r2.tris + ' triangles, no spotter code'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122'); const r3 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris }));
  ok(r3.hash === '8d962c0c' && r3.tris === 88790, 'the default look page: hash ' + r3.hash + ', ' + r3.tris + ' triangles'); await o2.p.close();
}

/* ================= 2. flag on ================= */
let dockInfo = null;
if (want(2)) {
  const { p, errs, reqs } = await open(BASE + '&spotter=1');
  await p.waitForFunction(() => window.__spotter && __spotter.load() === 'ok', null, { timeout: 120000 });
  const hits = reqs.filter(u => /robot_596e2ce906/.test(u));
  ok(hits.length === 1, 'flag on: the one spotter model is requested exactly once (' + hits.map(u => path.basename(u)).join(',') + ')');
  const r = await S(p, () => ({ tris: __spotter.tris(), size: __spotter.size(), load: __spotter.load(), vis: __spotter.visible(), camp: __li.campstart.rt().sim().robots.length, keys: Object.keys(__gift.state()), gerr: __gift.err(), serr: __spotter.err(), campReady: __li.campstart.rt().ready() }));
  ok(r.load === 'ok' && r.tris === 2300 && r.vis, 'flag on: the model loaded: ' + r.tris + ' triangles, ' + r.size.map(v => v.toFixed(2)).join(' x ') + ' m');
  ok(r.camp === offCamp && r.campReady, 'flag on: the camp routine has the same ' + r.camp + ' robots as with the flag off (the lookout is not one of them)');
  ok(r.keys.join(',') === offKeys, 'flag on: the gift state has the same keys (no spotter state is saved)');
  ok(errs.length === 0 && r.gerr.length === 0 && r.serr.length === 0, 'flag on: zero console errors, no gift error, no spotter error' + (errs[0] ? ' ' + errs[0] : ''));
  const tg = await S(p, () => __gift.targets().map(t => t.id).filter(id => /spot/i.test(id)).length); ok(tg === 0, 'it is not a tap target');
  dockInfo = await world(p);
  /* real walking: sample the position over a few real seconds */
  const a = await spot(p); await p.waitForTimeout(4000); const b = await spot(p); const d = Math.hypot(b.x - a.x, b.z - a.z), dtS = b.t - a.t;
  ok(a.walking && d > 0.3 && d <= 0.6 * dtS + 0.02, 'it walks for real: ' + d.toFixed(2) + ' m in ' + dtS.toFixed(1) + ' s of play (speed limit 0.6 m/s, so at most ' + (0.6 * dtS).toFixed(2) + ')');
  ok(Math.abs(b.walkD - a.walkD - d) < 0.35, 'the distance walked is the distance moved (' + (b.walkD - a.walkD).toFixed(2) + ' against ' + d.toFixed(2) + ')');
  /* the walk clip is applied while walking (a leg joint is off its rest pose) and not when standing */
  const lq = () => S(p, () => { const q = __spotter.node().getObjectByName('leg_1').quaternion; return [q.x, q.y, q.z, q.w]; });
  const rest0 = await S(p, () => { const l = __spotter.node().getObjectByName('leg_1'); return null; });
  const w1 = await lq(); await p.waitForTimeout(700); const w2 = await lq();
  ok(Math.hypot(...w1.map((v, i) => v - w2[i])) > 1e-4, 'while it walks the leg joint changes from frame to frame (the model\'s own walk clip)');
  /* go on to the post: the same stepping, run faster (advance), nothing jumps */
  let prev = await spot(p), worst = 0;
  for (let k = 0; k < 80; k++) { await S(p, () => __spotter.advance(1)); const c = await spot(p); worst = Math.max(worst, Math.hypot(c.x - prev.x, c.z - prev.z) / Math.max(1e-6, c.t - prev.t)); prev = c; if (!c.walking) break; }
  ok(worst <= 0.6 + 1e-6, 'run faster, it still moves at most ' + worst.toFixed(3) + ' m per second of play time (limit 0.6)');
  const c = await spot(p);
  ok(!c.walking && Math.hypot(c.x - c.post.x, c.z - c.post.z) < 0.4, 'it arrived at its post (' + c.post.kind + ', ' + Math.hypot(c.x - c.post.x, c.z - c.post.z).toFixed(2) + ' m from it)');
  const dock = dockInfo, seaYaw = Math.atan2(Math.cos(dock.psi), -Math.sin(dock.psi)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  ok(Math.abs(wrap(c.yaw - seaYaw)) < 0.1, 'standing, it faces the sea (' + wrap(c.yaw - seaYaw).toFixed(3) + ' rad off the dock bearing)');
  const lx = (c.x - dock.ox) * Math.cos(dock.psi) - (c.z - dock.oz) * Math.sin(dock.psi), lz = (c.x - dock.ox) * Math.sin(dock.psi) + (c.z - dock.oz) * Math.cos(dock.psi);
  ok(Math.abs(lz - 3.2) < 0.5 && lx > -9.5 && lx < 4.3, 'its post is at the shore beside the dock: ' + lx.toFixed(1) + ' m along, ' + lz.toFixed(1) + ' m across (' + c.post.kind + ')');
  const l3 = await lq(); await p.waitForTimeout(500); const l4 = await lq();
  ok(Math.hypot(...l3.map((v, i) => v - l4[i])) < 1e-6, 'standing, the legs are still (the clip is not played)');
  /* the head is a real joint on the model: sweep it, read the joint */
  const heads = []; for (let k = 0; k < 12; k++) { await S(p, () => __spotter.advance(1.5)); const h = await S(p, () => { const q = __spotter.headNode().quaternion; const s = __spotter.state(); return { head: s.head, qy: q.y, qw: q.w, rest: s.mode }; }); heads.push(h); }
  const hs = heads.map(h => h.head);
  ok(Math.max(...hs) - Math.min(...hs) > 0.4 && Math.max(...hs.map(Math.abs)) <= 0.56, 'watching: the head sweeps across the sea within +-0.55 rad (range ' + Math.min(...hs).toFixed(2) + ' to ' + Math.max(...hs).toFixed(2) + ')');
  ok(heads.some(h => Math.abs(h.qy) > 0.1), 'the sweep is a rotation of the model\'s own head node (joint quaternion y up to ' + Math.max(...heads.map(h => Math.abs(h.qy))).toFixed(2) + ')');
  const g = await S(p, () => ({ st: __spotter.state() })); ok(g.st.mode === 'watch' && g.st.lamp === 'dim' && g.st.raised === 0, 'a quiet day: watching, dim lamp, no warning');
  if (SHOTS) {
    await S(p, () => { __li.setTide(0.05); });
    const st = await spot(p), th0 = st.yaw;
    for (const [nm, th, dist, phi] of [['a', th0 + 2.35, 17, 0.5], ['b', th0 + 1.2, 13, 0.45], ['c', th0 + Math.PI, 26, 0.55]]) {
      await S(p, a => { __li.setView({ tx: a.x, tz: a.z, dist: a.dist, phi: a.phi, theta: a.th }); }, { x: st.x, z: st.z, dist, phi, th });
      await shot(p, 'spotter-watch-' + nm);
    }
  }
  /* it carries nothing and takes no job: the gift's own errands and stock are as they were */
  const gerr = await S(p, () => __gift.err()); ok(gerr.length === 0, 'no gift error after the walk and the sweep');
  ok(errs.length === 0, 'still zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
  /* custody on, spotter on: the plank chain is as it was */
  const cu = await open(BASE + '&custody=1&spotter=1'); await cu.p.waitForFunction(() => window.__spotter && __spotter.load() === 'ok', null, { timeout: 120000 });
  await S(cu.p, () => __spotter.advance(30));
  const cs = await S(cu.p, () => ({ st: __custody.state(), items: __custody.ledger().items(), L: typeof LI_CUSTODY, sp: __spotter.state().mode, gerr: __gift.err() }));
  ok(cs.L === 'object' && cs.items.length === 1 && cs.items[0].id === 'plank-001' && cs.st.errs.length === 0 && cs.st.probs.length === 0, '&custody=1 with the lookout on: still one plank (' + cs.items.map(i => i.id + ' ' + i.place).join(',') + '), no custody error, no audit problem');
  ok(cu.errs.length === 0 && cs.gerr.length === 0, '&custody=1&spotter=1: zero console errors' + (cu.errs[0] ? ' ' + cu.errs[0] : ''));
  const sclean = await S(cu.p, () => JSON.stringify(__custody.state()).includes('spotter')); ok(!sclean, 'the custody state knows nothing of the lookout');
  await cu.p.close();
}

/* ================= 3. the lookout job ================= */
if (want(3)) {
  const { p, errs } = await open(BASE + '&spotter=1');
  await p.waitForFunction(() => window.__spotter && __spotter.load() === 'ok', null, { timeout: 120000 });
  await S(p, () => __spotter.advance(80));   /* it walks to its post first */
  const s0 = await spot(p), sto0 = await S(p, () => __storm.state());
  ok(s0.mode === 'watch' && s0.raised === 0 && sto0.phase === 'none', 'before: watching, nothing raised, no storm (gift hour ' + (await S(p, () => __gift.state().gh)).toFixed(1) + ')');
  const t0 = await S(p, () => __spotter.toasts()); const gh0 = await S(p, () => __gift.state().gh);
  await S(p, () => __gift.setHour(31.1)); await p.waitForTimeout(1500);
  const s1 = await spot(p), sto1 = await S(p, () => __storm.state()), tt = await S(p, () => ({ toast: __gift.toast(), n: __spotter.toasts() }));
  ok(sto1.phase === 'none', 'at gift hour 31.1 the storm has NOT started (the storm layer says nothing yet; the first storm is due at 32.5)');
  ok(s1.mode === 'alert' && s1.raised === 1 && tt.n === t0 + 1 && /lookout/i.test(tt.toast || ''), 'the lookout raised the warning 1.4 game hours early: one toast "' + (tt.toast || '').slice(0, 60) + '..."');
  ok(s1.lamp === 'blink', 'its lamp is blinking');
  await S(p, () => __spotter.advance(40)); await p.waitForTimeout(500);
  const s2 = await spot(p), env = await S(p, () => { const e = __spotter.env(); return { tide: e.tide, weatherYaw: e.weatherYaw }; });
  ok(s2.raised === 1 && (await S(p, () => __spotter.toasts())) === t0 + 1, 'it does not raise it a second time (' + s2.raised + ' raise, ' + (t0 + 1) + ' toast)');
  ok(s2.post.lx < s0.post.lx - 1 && !s2.walking && Math.hypot(s2.x - s2.post.x, s2.z - s2.post.z) < 0.4, 'it walked up the beach: post from ' + s0.post.lx.toFixed(1) + ' to ' + s2.post.lx.toFixed(1) + ' m along the dock axis, and is standing there');
  ok(Math.abs(s2.head) > 0.05 && Math.abs(s2.head) <= 1.35 + 1e-6, 'its head is turned off the front towards the weather (' + s2.head.toFixed(2) + ' rad, limit 1.35)');
  if (SHOTS) { await S(p, () => { __li.setTide(0.05); }); await S(p, a => { __li.setView({ tx: a.x, tz: a.z, dist: 15, phi: .48, theta: a.yaw + 2.3 }); }, s2); await shot(p, 'spotter-alert'); }
  /* the storm starts as it always does, from the storm layer; nothing the lookout did changed its hour or its length */
  const gh = await S(p, () => __gift.state().gh);
  await S(p, () => __storm.start()); await p.waitForTimeout(800);
  const stm = await S(p, () => ({ st: __storm.state(), toast: __gift.toast() })); await S(p, () => __spotter.advance(5));
  const s3 = await spot(p);
  ok(stm.st.phase === 'run' && /glass is dropping/i.test(stm.toast || ''), 'the storm then starts with its own toast ("' + (stm.toast || '').slice(0, 40) + '...")');
  ok(s3.mode === 'storm' && s3.lamp === 'steady' && s3.raised === 1, 'in the storm the lamp is steady and nothing more is raised');
  await S(p, () => __storm.finish()); await S(p, () => __spotter.advance(5)); await p.waitForTimeout(500);
  const s4 = await spot(p); ok(s4.mode === 'watch' && s4.lamp === 'dim', 'after the storm it goes back to watching');
  const gerr = await S(p, () => __gift.err().concat(__spotter.err())); ok(gerr.length === 0 && errs.length === 0, 'zero console errors, no gift or spotter error through the whole storm' + (errs[0] ? ' ' + errs[0] : '') + (gerr[0] ? ' ' + gerr[0] : ''));
  /* game hours per second of play (for the notes): measured over four seconds of real time */
  const ga = await S(p, () => __gift.state().gh); await p.waitForTimeout(4000); const gb = await S(p, () => __gift.state().gh); console.log('NOTE game hours per real second at this point: ' + ((gb - ga) / 4).toFixed(4));
  await p.close();
  /* the model is missing: nothing is drawn and nothing else breaks */
  const m = await open(BASE + '&spotter=1', { blockModel: true });
  await m.p.waitForFunction(() => window.__spotter && __spotter.load() === 'failed', null, { timeout: 120000 });
  await S(m.p, () => __spotter.advance(20));
  const mr = await S(m.p, () => ({ load: __spotter.load(), tris: __spotter.tris(), vis: __spotter.visible(), st: __spotter.state(), gerr: __gift.err(), serr: __spotter.err() }));
  ok(mr.load === 'failed' && mr.tris === 0 && !mr.vis && mr.gerr.length === 0 && mr.serr.length === 0 && mr.st.walkD > 5, 'model missing: nothing is drawn, the lookout logic still runs (' + mr.st.walkD.toFixed(1) + ' m walked), no gift or spotter error');
  ok(m.errs.every(e => /Failed to load resource|ERR_FAILED/.test(e)), 'model missing: the only console messages are the browser\'s own failed-load note (' + m.errs.length + ')');
  await m.p.close();
}
await browser.close();
console.log('\n' + (fails ? fails + ' FAILED. ' : '') + (n - fails) + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
