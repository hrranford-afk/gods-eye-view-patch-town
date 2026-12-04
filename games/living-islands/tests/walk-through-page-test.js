/* NO WALKING THROUGH THINGS (&game=gift&level=1&crew=1&traffic=1, and again with &grip=1), page test: headless chromium on software GL (swiftshader).
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/walk-through-page-test.js [grip=1] [t=600] [measure=1]
        (the checkout path must not contain "story" or "crew" above the repo; slow: allow 30 minutes; measure=1 prints the numbers and never fails)
   Reads the page's own state only. EVERY step (0.1 s of game time: the crew's own advance(), which also runs the camp routine and the traffic glue, then the physical layer's tick for the lent-out errands):
     every robot (camp, crew, lent-out errand: sim.robots) has a body circle (traffic.js glue radius, 0.42 m)
     every footprint is read from the game's own data: the page's exclusion circles (hut, crate, tender, build sites, the camp's lean-to, barrel, rack, stack, cairn, wreck, jetty) and, with &traffic=1, the yard's bay sheds, heap piles,
       bench, stock stores and lantern post (LI_TRAFFIC.glue.world().circles); the dressing's solid props (the lean-to's workbench, lantern posts, crates, drums, bags, coils: __dress.plan().solid); the jetty's posts (repair sockets)
     an OVERLAP is a robot body circle that dips more than 2 cm into a footprint circle (own bay for its own robot excepted: it lives there); a robot-robot overlap is two body circles closer than 0.82 m
   1 the run: 600 s of game time with the crew job going (and the whole job finishing: every piece counted once, audit clean, stock right); counts of overlaps by building and by robot, robot-robot count and the closest two robots
   2 a lent-out errand robot on a real crate-fetch errand (a delivery crate on the beach, fetched to the yard) obeys the same rules, in the same page, after the crew job
   3 no teleport, no speed-up (peak step speed / the robot's speed), no console error */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => { const a = process.argv.find(q => q.startsWith(k + '=')); return a ? a.split('=')[1] : null; };
const GRIP = arg('grip') === '1', T_RUN = +(arg('t') || 600), MEASURE = arg('measure') === '1';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c && !MEASURE) fails++; };
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await ctx.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(1800000);
p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&crew=1&traffic=1' + (GRIP ? '&grip=1' : '') + '&q=high&device=desktop&giftsave=1&glide=0&weather=fair');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 });
await p.waitForFunction(() => window.__crew && window.__dress && __dress.ready() && __dress.settled(), null, { timeout: 300000 }).catch(() => { });
await p.waitForTimeout(2000);
const info = await p.evaluate(() => ({ traffic: !!(window.LI_TRAFFIC && LI_TRAFFIC.glue.on()), crew: typeof window.__crew, dress: !!(window.__dress && __dress.ready()), grip: !!(window.LI_GRIP_VIEW && LI_GRIP_VIEW.on) }));
ok(info.traffic && info.crew === 'object' && info.dress && (!GRIP || info.grip), 'the page has traffic, the crew, the dressing' + (GRIP ? ' and the grip layer' : '') + ' (' + JSON.stringify(info) + ')');

/* the recorder lives in the page: window.__wt = { step(dt), report() } */
await p.evaluate(() => {
  const R = (window.LI_TRAFFIC && LI_TRAFFIC.glue.radius) || 0.42, TOL = .02, sim = () => __li.campstart.rt().sim();
  const WT = window.__wt = { n: 0, t: 0, bldg: {}, byRobot: {}, rr: {}, rrN: 0, minSep: 1e9, minAt: null, maxRatio: 0, ratioWho: null, mode: {}, examples: [], rrExamples: [], errandN: 0, errandBldg: 0, errandRR: 0, errandSeen: {}, jump: 0, last: null, fast: [] };
  const footprints = () => {
    const out = [], seen = new Set(), add = (x, z, r, src, own) => { const k = Math.round(x * 20) + ',' + Math.round(z * 20) + ',' + Math.round(r * 20); if (seen.has(k)) return; seen.add(k); out.push({ x, z, r, src, own }); };
    const addC = c => add(c.x, c.z, c.r, c.own || 'site', c.own);
    LI_TRAFFIC.glue.world().circles.forEach(c => { if (c.r === 8.5) return; addC(c); });
    try { __dress.plan().solid.forEach(s => add(s.x, s.z, s.r, s.kind === 'bench' ? 'lean-to' : 'prop-' + s.kind)); } catch (e) { /* no dressing */ }
    try { __li.repair.sockets().filter(q => q.kind === 'post').forEach(q => add(q.p[0], q.p[2], .3, 'jetty-pile')); } catch (e) { /* none */ }
    return out;
  };
  WT.fp = footprints(); WT.spot = {}; WT.gh = {};
  const goalOf = (r, i, errIdx) => { try { if (errIdx[i] !== undefined) return LI_TRAFFIC.glue.head(r, i); const c = LI_TRAFFIC.glue.crewHead && LI_TRAFFIC.glue.crewHead(r, i); if (c) return c; if (r.path && r.path[r.pi]) return { x: r.path[r.pi][0], z: r.path[r.pi][1] }; } catch (e) { /* none */ } return null; };
  WT.step = function (dt) {
    const s = sim(), fp = WT.fp, errIdx = {}; try { LI_PHYS.page.state().err.forEach(e => { errIdx[e.i] = e.role; }); } catch (e) { /* none */ }
    let crewIdx = {}; try { __crew.map().forEach(m => { crewIdx[m.i] = m.crew; }); } catch (e) { /* none */ }
    WT.n++; WT.t += dt;
    s.robots.forEach((r, i) => { const g = goalOf(r, i, errIdx); if (g) { const h = WT.gh[i] || (WT.gh[i] = []); if (!h.length || Math.hypot(h[h.length - 1].x - g.x, h[h.length - 1].z - g.z) > .01 || WT.t - h[h.length - 1].t > 1) h.push({ x: g.x, z: g.z, t: WT.t }); else h[h.length - 1].t = WT.t; if (h.length > 6) h.shift(); } });   /* the places each robot has been heading for in the last 3 s */
    s.robots.forEach((r, i) => {
      const mode = errIdx[i] !== undefined ? 'errand:' + errIdx[i] : (r.state === 'task' && crewIdx[i] ? 'crew' : (crewIdx[i] ? 'crew-home' : 'camp')); WT.mode[mode] = (WT.mode[mode] || 0) + 1;
      if (errIdx[i] === 'crate') WT.errandN++;
      const bay = s.YP.bays[r.bay];
      for (const c of fp) {
        if (c.own === 'bay' && bay && Math.hypot(c.x - bay.x, c.z - bay.z) < .1) continue;   /* its own bay: it lives there */
        const d = Math.hypot(r.x - c.x, r.z - c.z), pen = c.r + R - (c.own === 'heap' ? .12 : TOL) - d;   /* a heap pile is reached into by hand: 12 cm of contact is the reach, not a walk-through */
        if (pen > 0) { const gl = goalOf(r, i, errIdx), gh = WT.gh[i] || []; if (gh.some(q => WT.t - q.t < 3 && Math.hypot(q.x - c.x, q.z - c.z) < c.r + R + .15)) { const k2 = mode.split(':')[0] + '>' + c.src + '@' + c.x.toFixed(1) + ',' + c.z.toFixed(1); WT.spot[k2] = (WT.spot[k2] || 0) + 1; continue; }   /* the robot is on its way to work AT this footprint (its leg ends in it): reported apart, not a walk-through */
          const k = c.src + '@' + c.x.toFixed(1) + ',' + c.z.toFixed(1); const o = WT.bldg[k] || (WT.bldg[k] = { n: 0, max: 0, r: c.r }); o.n++; o.max = Math.max(o.max, pen + TOL); const q = WT.byRobot[i + ':' + mode] || (WT.byRobot[i + ':' + mode] = { n: 0 }); q.n++;
          if (errIdx[i] === 'crate') WT.errandBldg++; if (WT.examples.length < 8 && !WT.examples.some(e => e.k === k && e.i === i)) WT.examples.push({ t: +WT.t.toFixed(1), i, mode, k, d: +d.toFixed(2), r: c.r }); }
      }
      for (let j = i + 1; j < s.robots.length; j++) { const o = s.robots[j], d = Math.hypot(r.x - o.x, r.z - o.z); if (d < WT.minSep) { WT.minSep = d; WT.minAt = { t: +WT.t.toFixed(1), i, j }; }
        if (d < 2 * .75 - TOL) WT.rrReal = (WT.rrReal || 0) + 1;   /* drawn-size (2 x 0.75) count: reported, not asserted: the crew model keeps robots 1.3 m apart (HARD) */
        if (d < 2 * .65 - TOL) { WT.rrN++; const k = i + '/' + j; WT.rr[k] = (WT.rr[k] || 0) + 1; if (errIdx[i] === 'crate' || errIdx[j] === 'crate') WT.errandRR++; if (WT.rrExamples.length < 6) WT.rrExamples.push({ t: +WT.t.toFixed(1), i, j, d: +d.toFixed(2), mi: mode }); } }
      if (WT.last && WT.last[i]) { const dd = Math.hypot(r.x - WT.last[i].x, r.z - WT.last[i].z); if (dd > 3) WT.jump++; const v = r.v || .8, ratio = dd / dt / v; if (ratio > WT.maxRatio) { WT.maxRatio = ratio; WT.ratioWho = i + ':' + mode + ' t' + WT.t.toFixed(1) + ' step ' + dd.toFixed(2) + ' m v ' + v; } if (ratio > 1.6 && WT.fast.length < 6) WT.fast.push({ t: +WT.t.toFixed(1), i, mode, dd: +dd.toFixed(2), v }); }
    });
    WT.last = s.robots.map(r => ({ x: r.x, z: r.z }));
  };
  WT.run = function (sec, o) { o = o || {}; let t = 0; WT.last = null;   /* the page's own frames run between two calls: the first step of a call has no earlier position */ const J = () => __crew.model(); while (t < sec - 1e-9) { const d = .1; try { __crew.advance(d); } catch (e) { WT.err = e.message; } try { LI_PHYS.page.tick(d); } catch (e) { WT.err = e.message; } WT.step(d); t += d; if (o.until && o.until()) return true; } return false; };
  WT.report = () => ({ n: WT.n, t: +WT.t.toFixed(0), bldg: WT.bldg, byRobot: WT.byRobot, rr: WT.rr, rrN: WT.rrN, rrReal: WT.rrReal, minSep: +WT.minSep.toFixed(2), minAt: WT.minAt, maxRatio: +WT.maxRatio.toFixed(2), ratioWho: WT.ratioWho, mode: WT.mode, examples: WT.examples, rrExamples: WT.rrExamples, errandN: WT.errandN, errandBldg: WT.errandBldg, errandRR: WT.errandRR, jump: WT.jump, spot: WT.spot, fast: WT.fast, nfp: WT.fp.length, fpSrc: WT.fp.reduce((a, c) => { a[c.src] = (a[c.src] || 0) + 1; return a; }, {}), err: WT.err || null });
});

/* ---- 1. the run: the crew job, 600 s of game time ---- */
await p.evaluate(() => { __gift.setHour(10); __crew.start(); });
const started = await p.evaluate(() => ({ s: __crew.started(), why: __crew.why(), n: __crew.model() && __crew.model().pieces.length, base: Object.assign({}, __gift.state().stock) }));
ok(started.s, 'the crew job starts (' + (started.why || 'ok') + ', ' + started.n + ' pieces)');
let done = 0; const CH = 50;
while (done < T_RUN) { await p.evaluate(s => { __wt.run(s); }, Math.min(CH, T_RUN - done)); done += CH; process.stdout.write('.'); }
console.log('');
const a = await p.evaluate(() => { const J = __crew.model(), M = LI_CREW_MODEL; return { rep: __wt.report(), done: J.done, t: J.t, counts: M.counts(J), line: __crew.line(), errs: __crew.errs() }; });
const sumB = o => Object.values(o).reduce((s, v) => s + v.n, 0);
console.log('RUN 1 (' + a.rep.t + ' s, ' + a.rep.n + ' steps, ' + a.rep.nfp + ' footprints ' + JSON.stringify(a.rep.fpSrc) + ')');
console.log('  robot modes (robot-steps): ' + JSON.stringify(a.rep.mode));
console.log('  BUILDING overlaps: ' + sumB(a.rep.bldg) + ' robot-steps; by building: ' + JSON.stringify(a.rep.bldg));
console.log('  WORK-SPOT overlaps (leg ends inside the footprint it serves; not counted above): ' + JSON.stringify(a.rep.spot));
console.log('  by robot: ' + JSON.stringify(a.rep.byRobot));
console.log('  first examples: ' + JSON.stringify(a.rep.examples));
console.log('  robot pairs closer than the drawn bodies (2 x 0.75 m), not asserted: ' + (a.rep.rrReal || 0) + ' pair-steps');
console.log('  ROBOT-ROBOT overlaps (closer than 1.3 m, the crew model HARD): ' + a.rep.rrN + ' robot-pair-steps ' + JSON.stringify(a.rep.rr) + '; closest two robots ' + a.rep.minSep + ' m at ' + JSON.stringify(a.rep.minAt) + ' ' + JSON.stringify(a.rep.rrExamples));
console.log('  peak step speed / robot speed ' + a.rep.maxRatio + ' (' + a.rep.ratioWho + '), jumps over 3 m: ' + a.rep.jump + ' fast ' + JSON.stringify(a.rep.fast) + ', crew ' + a.line);
ok(sumB(a.rep.bldg) === 0, 'run 1: no robot body circle overlapped a building footprint in ' + a.rep.t + ' s (' + sumB(a.rep.bldg) + ' robot-steps)');
ok(a.rep.rrN === 0, 'run 1: no two robots overlapped (' + a.rep.rrN + ' pair-steps, closest ' + a.rep.minSep + ' m)');

/* ---- the job runs to its end, nothing lost ---- */
let guard = 0; while (guard++ < 130 && !(await p.evaluate(() => __crew.model().done))) await p.evaluate(() => { __wt.run(50); });
const e = await p.evaluate(base => { const J = __crew.model(), M = LI_CREW_MODEL; let audit = 'ok'; try { M.audit(J); } catch (x) { audit = x.message; } const c = M.counts(J), st = __gift.state().stock, cr = M.credited(J);
  return { done: J.done, t: J.t, audit, heap: c.heap, used: c.used, shore: c.shore, hand: c.hand, n: J.pieces.length, rise: ['planks', 'rope', 'glass', 'metal'].reduce((a, k) => a + cr[k], 0) === J.pieces.length, uncounted: J.pieces.filter(q => !q.credited).length, errs: __crew.errs() }; }, started.base);
ok(e.done && e.audit === 'ok' && e.heap + e.used === e.n && e.shore === 0 && e.hand === 0 && e.uncounted === 0 && e.rise, 'the whole crew job still finishes: ' + e.heap + ' of ' + e.n + ' pieces on heaps (' + e.used + ' more taken by a build), none lost or counted twice, every piece counted into the stock exactly once, audit ' + e.audit + ' (' + e.t.toFixed(0) + ' s)');

/* ---- 2. a lent-out errand robot on a real crate-fetch errand ---- */
await p.evaluate(() => { __wt.run(30); });   /* the crew robots go home and are given back to the camp */
await p.evaluate(() => { __gift.deliverNow('rope'); });
const gotCrate = await p.waitForFunction(() => __gift.crates().some(c => c.item === 'rope'), null, { timeout: 120000 }).then(() => true).catch(() => false);
let sawErrand = false, fetched = false, tries = 0;
const before = await p.evaluate(() => { const r = __wt.report(); return { errandN: r.errandN, bldg: Object.values(r.bldg).reduce((s, v) => s + v.n, 0), rrN: r.rrN }; });
while (tries++ < 40 && !fetched) {
  const r = await p.evaluate(() => { __wt.run(10); const st = LI_PHYS.page.state(); return { err: st.err.map(q => q.role), crates: __gift.crates().map(c => ({ n: c.n, item: c.item, st: c.st })), rep: __wt.report() }; });
  if (r.err.includes('crate')) sawErrand = true; if (sawErrand && !r.err.includes('crate')) fetched = true;
  if (tries % 10 === 0) console.log('  errand wait ' + tries * 10 + ' s: errands ' + JSON.stringify(r.err) + ' crates ' + JSON.stringify(r.crates));
}
const b = await p.evaluate(() => __wt.report());
const errBldg = b.errandBldg, errRR = b.errandRR;
console.log('RUN 2 crate errand: crate arrived ' + gotCrate + ', errand seen ' + sawErrand + ', finished ' + fetched + ', errand robot-steps ' + (b.errandN - before.errandN) + ', its building overlaps ' + errBldg + ', its robot-robot overlaps ' + errRR);
ok(gotCrate && sawErrand && fetched && b.errandN - before.errandN > 50, 'a delivery crate was fetched by a lent-out robot on a real errand (' + (b.errandN - before.errandN) + ' robot-steps on the errand)');
ok(errBldg === 0 && errRR === 0, 'the lent-out errand robot overlapped no building and no robot (' + errBldg + ' and ' + errRR + ')');
const fin = await p.evaluate(() => __wt.report());
console.log('TOTAL building overlaps (all runs) ' + sumB(fin.bldg) + ' ' + JSON.stringify(fin.bldg) + '; robot-robot ' + fin.rrN + ' ' + JSON.stringify(fin.rr) + '; closest ' + fin.minSep);
ok(fin.jump === 0 && fin.maxRatio <= 1.25, 'no teleport (jumps over 3 m: ' + fin.jump + '), no speed-up (peak step speed ' + fin.maxRatio + ' x the robot speed, ' + fin.ratioWho + ')');
ok(errs.length === 0 && !fin.err && a.errs.length === 0, 'zero console errors, no crew error, no step error' + (errs[0] ? ' ' + errs[0] : '') + (fin.err ? ' ' + fin.err : ''));
console.log(fails ? 'FAILED ' + fails : 'ALL PASSED');
await browser.close(); process.exit(fails ? 1 : 0);
