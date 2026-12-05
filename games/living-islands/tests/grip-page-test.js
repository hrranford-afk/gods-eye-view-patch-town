/* THE GRIP (&game=gift&crew=1&grip=1), page test: headless chromium on software GL (swiftshader), not a device. See grip/GRIP.md.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/grip-page-test.js [only=1,2,3,4,5] [cap=<model seconds for part 3>]      (do NOT run from a directory whose path contains "story")
   1 flag OFF is unchanged: &crew=1 without &grip=1 requests no grip file and has no grip global; &grip=1 without &crew=1 the same; the default look page keeps hash 8d962c0c and 88,790 triangles
   2 flag ON, the whole job, robots at the page's plain scale: every step is the crew's own step (__crew.advance); measured on the drawn scene every step:
       scale    the grip layer's scale of each robot equals the robot node's world matrix scale, measured here independently
       turning  no robot turns faster than 2 rad/s while the crew drives it (on its charging post the camp's own code turns it); when the ledger grants 'reach' the robot's working side faces the piece
       hand     a held piece stays on the tool (slip), no piece moves further in a step than a hand can carry it, no piece moves while nothing holds it, no fallback pinned piece
       carry    a plank being carried does not pass through the robot's middle
       beam     the two-robot beam rises, travels and comes down without a step larger than its rates allow, and ends lying still on its stack
       ledger   every grip in the log runs approach, unfold, reach, seat, lift, carry, lower, release, done in order; the ledger audit passes; ledger and crew agree; every tool head made at least one grip; every robot kind gripped
   3 the same with &polish=1 (the robots are drawn 1.25 times larger): same checks, capped in model time (cap=, default 420 s)
   7 THE PLAIN LINK (&level=1 and nothing else: the grip is on by itself, high and low tier). 6 level one (&level=1&crew=1&grip=1) to the end, three runs and one with &traffic=1: 24 of 24 or every uncleared piece named; ledger and crew agree on every heap slot (only=6)
   4 the camera and the page: &gripcam=1 follows a robot (feet, hand and caption on screen), the caption names the phase, Island view returns the camera, a tap picks a robot;
     a tier change (setQuality low, then high) keeps the grip group in the live scene and the job goes on; a stretch on the page's own frames (no test stepping) gives no jump and no error */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const onlyArg = arg('only', ''), want = k => !onlyArg || onlyArg.split(',').includes(String(k)), CAP3 = +arg('cap', '420');
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0';
async function open(qs) {
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = [], reqs = []; const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  p.setDefaultTimeout(900000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); }
  return { p, errs, reqs };
}
const S = (p, f, a) => p.evaluate(f, a);
const GRIPREQ = u => /grip_view\.js|grip\/grip_model\.js/.test(u);

/* ================= 1. flag off ================= */
if (want(1)) {
  const a = await open(BASE + '&crew=1'); await a.p.waitForTimeout(2000);
  const ra = await S(a.p, () => ({ g: typeof window.__grip, v: typeof window.LI_GRIP_VIEW, m: typeof window.LI_GRIP_MODEL, cap: !!document.getElementById('grip-cap'), crew: typeof window.__crew }));
  ok(ra.g === 'undefined' && ra.v === 'undefined' && ra.m === 'undefined' && !ra.cap && ra.crew === 'object', '&crew=1 without &grip=1: the crew is there, no grip global, no grip caption');
  ok(!a.reqs.some(GRIPREQ) && a.errs.length === 0, '&crew=1 without &grip=1: no grip file is requested, zero console errors' + (a.errs[0] ? ' ' + a.errs[0] : '')); await a.p.close();
  const b = await open(BASE + '&grip=1&gripcam=1'); const rb = await S(b.p, () => typeof window.__grip);
  ok(rb === 'undefined' && !b.reqs.some(GRIPREQ) && b.errs.length === 0, '&grip=1 without &crew=1: nothing is loaded, zero console errors'); await b.p.close();
  const o = await open('?ui=0&q=high&seed=1122&crew=1&grip=1'); const r2 = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, g: typeof window.__grip }));
  ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.g === 'undefined' && !o.reqs.some(GRIPREQ), 'a look page (not a gift page) with &crew=1&grip=1: hash ' + r2.hash + ', ' + r2.tris + ' triangles, no grip code'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122'); const r3 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r3.hash === '8d962c0c' && r3.tris === 88790, 'the default look page: hash ' + r3.hash + ', ' + r3.tris + ' triangles'); await o2.p.close();
}

/* the sampler that runs inside the page: steps the crew's own step and measures the drawn scene after every step */
const installSampler = () => {
  const G = __grip, wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; }, hyp = Math.hypot;
  const M = { steps: 0, t: 0, yawRate: 0, yawWho: '', kErr: 0, k: {}, slip: 0, slipWho: '', pieceStep: 0, pieceStepWho: '', freeMove: 0, freeWho: '', faceErr: 0, faceN: 0, plankMin: 9, plankN: 0, plankWho: '', states: {}, tools: {}, kinds: {}, beamStep: 0, beamVy: 0, beamLift: 0, beamTop: 0, beamSeen: {}, cons: [], prev: null, prevSt: {}, prevP: null, prevB: null, handAtSeat: 0, seatN: 0 };
  const v = new THREE.Vector3();
  window.__gm = M;
  window.__gstep = (count, dt, cap) => {
    const rt = __li.campstart.rt(), CFG = G.CFG;
    for (let i = 0; i < count; i++) {
      if (__crew.done() || __crew.model().t >= cap) break;
      __crew.advance(dt); M.steps++; M.t = __crew.model().t;
      const st = G.state(), ps = G.pieces(), bs = G.beams(), map = __crew.map();
      for (const rid in st) {
        const b = st[rid]; if (!b.node) continue; const idx = map.findIndex(m => m.id === rid), node = rt.node(map[idx].camp !== undefined ? map[idx].camp : idx);
        if (node) { node.updateMatrixWorld(true); const k = v.setFromMatrixColumn(node.matrixWorld, 0).length(); M.k[rid] = [+k.toFixed(3), +b.k.toFixed(3), b.kind]; M.kErr = Math.max(M.kErr, Math.abs(k - b.k)); }
        const pr = M.prev && M.prev[rid];
        const mrp = __crew.model().robots.find(q => q.id === rid); if (pr && !(mrp && mrp.parked)) { const r = Math.abs(wrap(b.yaw - pr.yaw)) / dt; if (r > M.yawRate) { M.yawRate = r; M.yawWho = rid + ' at ' + M.t.toFixed(1) + ' s in ' + b.st; } }
        (M.states[rid] = M.states[rid] || {})[b.st] = 1;
        if (b.st === 'unfold' && M.prevSt[rid] === 'approach' && b.piece && b.tool !== 'claw') { const e = Math.abs(wrap(Math.atan2(b.piece[0] - b.node[0], b.piece[2] - b.node[2]) - (b.yaw + (b.tool === 'claws' ? 0 : CFG[b.kind].turn))));   /* own claws: the crab faces the timber head on (one claw on a coil stands beside it: not counted) */ M.faceErr = Math.max(M.faceErr, e); M.faceN++; }
        if (b.held) { if (b.slip > M.slip) { M.slip = b.slip; M.slipWho = rid + ' ' + b.pid + ' in ' + b.st; } if (b.st === 'raise' && M.prevSt[rid] === 'close') { M.seatN++; M.handAtSeat = Math.max(M.handAtSeat, Math.abs(hyp(b.contact[0] - b.piece[0], b.contact[2] - b.piece[2]) - (b.tool === 'pinch' || b.tool === 'claw' ? .2 : 0)));   /* the padded gripper takes a coil at its rim, 0.2 m from its middle */ } }
        if (b.st === 'fold' && M.prevSt[rid] !== 'fold') { M.tools[b.tool] = (M.tools[b.tool] || 0) + 1; M.kinds[b.kind] = (M.kinds[b.kind] || 0) + 1; }
        if (b.held && b.st === 'carry' && ps[b.pid] && ps[b.pid].kind === 'planks') { const q = ps[b.pid], ux = Math.cos(q.yaw), uz = -Math.sin(q.yaw), rx = b.node[0] - q.pos[0], rz = b.node[2] - q.pos[2], s = Math.max(-.7, Math.min(.7, rx * ux + rz * uz)), d = hyp(rx - s * ux, rz - s * uz); M.plankN++; if (d < M.plankMin) { M.plankMin = d; M.plankWho = rid + ' (' + b.kind + ') ' + b.pid; } }
        M.prevSt[rid] = b.st;
      }
      if (M.prevP) for (const id in ps) { const a = ps[id].pos, c = M.prevP[id].pos, d = hyp(a[0] - c[0], a[1] - c[1], a[2] - c[2]); if (d > M.pieceStep) { M.pieceStep = d; M.pieceStepWho = id + ' at ' + M.t.toFixed(1) + ' s held by ' + ps[id].held; } if (!ps[id].held && !M.prevP[id].held && d > M.freeMove) { M.freeMove = d; M.freeWho = id + ' at ' + M.t.toFixed(1); } }
      if (M.prevB) for (let j = 0; j < bs.length; j++) { const a = bs[j].pos, c = M.prevB[j].pos, d = hyp(a[0] - c[0], a[1] - c[1], a[2] - c[2]); M.beamStep = Math.max(M.beamStep, d); M.beamVy = Math.max(M.beamVy, Math.abs(a[1] - c[1])); M.beamLift = Math.max(M.beamLift, bs[j].lift || 0); M.beamTop = Math.max(M.beamTop, a[1] - bs[j].ground); (M.beamSeen[bs[j].id] = M.beamSeen[bs[j].id] || {})[bs[j].place.split(':')[0]] = 1; }
      if (M.steps % 20 === 0) { const c = G.consistent(); if (c.length && M.cons.length < 5) M.cons.push(M.t.toFixed(1) + ' ' + c[0]); }
      M.prev = st; M.prevP = ps; M.prevB = bs;
    }
    return { done: __crew.done(), t: M.t };
  };
};
const SUM = () => { const M = window.__gm, G = __grip, L = G.ledger(), PH = ['approach', 'unfold', 'reach', 'seat', 'lift', 'carry', 'lower', 'release', 'done'], byG = {}; let bad = 0, full = 0, gap = 0;
  for (let i = 0; i < L.log.length; i++) { const e = L.log[i]; if (e.n !== i + 1) gap++; if (e.type !== 'phase') continue; const k = e.robot + '|' + e.piece + '|' + (e.grip || ''); (byG[k] = byG[k] || []).push(e.phase); }
  const seqs = {}; for (const k in byG) { const s = byG[k].join(','); seqs[s] = (seqs[s] || 0) + 1; }
  let audit = 'ok'; try { window.LI_GRIP_MODEL.audit(L); } catch (e) { audit = e.message; }
  const st = G.state(), o = {}; for (const r in st) o[r] = { kind: st[r].kind, arm: st[r].arm, grips: st[r].grips, refusals: st[r].refusals, retries: st[r].retries, ikMax: st[r].ikMax, st: st[r].st };
  const types = {}; for (const e of L.log) types[e.type] = (types[e.type] || 0) + 1;
  return { M: Object.assign({}, M, { prev: null, prevP: null, prevB: null }), gaveUp: G.gaveUp(), swapped: G.swapped(), retryLog: G.retryLog(), setBacks: G.setBacks(), counts: window.LI_GRIP_MODEL.counts(L), uncleared: Object.keys(G.pieces()).filter(id => G.pieces()[id].place === 'rest:shore' || G.pieces()[id].place.indexOf('tool:') === 0), jumps: G.jumps(), jl: G.jumpLog().slice(0, 3), loose: G.loose(), fallbacks: G.fallbacks(), errs: G.errs(), cerr: __crew.errs(), cons: G.consistent(), audit, gap, types, logN: L.log.length, sample: L.log.slice(0, 12).map(e => e.type + ':' + e.phase), robots: o, done: __crew.done(), line: __crew.line(), beams: G.beams(), beamWhy: G.beamWhy(), inScene: G.inScene(), tris: G.tris(), gerr: __gift.err(), pieces: Object.values(G.pieces()).reduce((a, q) => { const k = q.place.split(':')[0]; a[k] = (a[k] || 0) + 1; return a; }, {}), phases: (() => { const per = {}; for (const e of L.log) { if (!e.phase || !e.piece) continue; const k = e.robot + '|' + e.piece; (per[k] = per[k] || []).push(e.phase); } let okN = 0, badL = []; for (const k in per) { const s = per[k].filter((x, i, a) => i === 0 || a[i - 1] !== x); let good = true; for (let i = 1; i < s.length; i++) { const d = PH.indexOf(s[i]) - PH.indexOf(s[i - 1]); if (!(d === 1 || (s[i - 1] === 'done' && s[i] === 'approach') || (s[i] === 'approach') || (s[i] === 'gaveup' && ['approach', 'unfold', 'reach'].indexOf(s[i - 1]) >= 0) || (s[i] === 'left' && s[i - 1] === 'approach'))) good = false; } if (good) okN++; else if (badL.length < 3) badL.push(k + ' ' + s.join('>')); } return { okN, badL, n: Object.keys(per).length }; })() }; };

async function job(label, extra, cap, whole) {
  const { p, errs, reqs } = await open(BASE + '&crew=1&grip=1' + extra);
  ok(reqs.some(u => /grip\/grip_model\.js/.test(u)) && reqs.some(u => /grip_view\.js/.test(u)), label + ': the ledger and the page layer are the files that load');
  const s0 = await S(p, () => { __crew.start(); __crew.tick = () => __grip.rebind(); return { on: !!(window.__grip && __grip.on), started: __crew.started(), n: Object.keys(__grip.pieces()).length, beams: __grip.beams().length, robots: Object.keys(__grip.state()).length, inScene: __grip.inScene(), tris: __grip.tris(), tool: __grip.toolTris() }; });
  ok(s0.on && s0.started && s0.n >= 10 && s0.robots >= 3 && s0.inScene, label + ': the job starts with the grip layer on: ' + s0.n + ' pieces as single meshes, ' + s0.beams + ' long beam(s), ' + s0.robots + ' robots, group in the live scene');
  ok(s0.tris.tools + s0.tris.booms + s0.tris.pieces < 20000, label + ': triangles added: pieces ' + s0.tris.pieces + ', tool heads ' + s0.tris.tools + ', booms ' + s0.tris.booms + ' (one head each: ' + JSON.stringify(s0.tool) + ')');
  await S(p, installSampler);
  const t0 = Date.now(); let r = { done: false, t: 0 };
  while (!r.done && r.t < cap && Date.now() - t0 < 50 * 60e3) r = await S(p, a => window.__gstep(150, .1, a), cap);
  const u = await S(p, SUM), M = u.M;
  console.log('     ' + label + ': ' + M.steps + ' steps, ' + M.t.toFixed(0) + ' model seconds, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s wall; ' + u.line + '; robots ' + JSON.stringify(u.robots));
  for (const q of u.retryLog.slice(0, 12)) console.log('     ' + label + ': failed try ' + JSON.stringify(q));
  for (const q of u.gaveUp) console.log('     ' + label + ': gave up ' + JSON.stringify(q));
  console.log('     ' + label + ': ' + u.retryLog.length + ' failed tries, ' + u.gaveUp.length + ' given up, ' + u.setBacks + ' set back by the tool; not cleared: ' + (u.uncleared.join(' ') || 'none') + '; barred in the ledger: ' + (u.counts.barred.join(' ') || 'none'));
  ok(u.counts.gaveUp === u.gaveUp.length + u.swapped.length && u.counts.tool + u.counts.rest === u.counts.total && u.gaveUp.every(q => u.counts.barred.indexOf(q.pid) >= 0), label + ': GIVE UP the counts balance: ' + u.counts.total + ' pieces, ' + u.counts.rest + ' at rest, ' + u.counts.tool + ' in a tool, ' + u.counts.gaveUp + ' grips given up (' + u.swapped.length + ' of them the crab changing from its claws to its arm)');
  if (whole) ok(u.done || (u.uncleared.length > 0 && u.uncleared.every(id => u.counts.barred.indexOf(id) >= 0)), label + ': the whole job finishes, or every piece not cleared is named as given up (' + u.line + ', pieces by place ' + JSON.stringify(u.pieces) + ', not cleared: ' + (u.uncleared.join(' ') || 'none') + ')');
  else ok(Object.values(u.robots).every(b => b.grips >= 1), label + ': capped at ' + cap + ' model seconds; every robot gripped (' + u.line + ')');
  ok(errs.length === 0 && u.errs.length === 0 && u.cerr.length === 0 && u.gerr.length === 0, label + ': zero console errors, zero grip errors, zero crew errors' + (errs[0] ? ' ' + errs[0] : '') + (u.errs[0] ? ' ' + JSON.stringify(u.errs[0]) : ''));
  const ks = Object.values(M.k);
  ok(ks.length >= 3 && M.kErr < 1e-3, label + ': SCALE the layer\'s scale of each robot is the node\'s world matrix scale: ' + Object.entries(M.k).map(([r2, a]) => r2 + ' ' + a[2] + ' ' + a[0]).join(', ') + ' (largest difference ' + M.kErr.toExponential(1) + ')');
  ok(M.yawRate <= 2.0 + .05, label + ': TURNING the fastest turn of any robot is ' + M.yawRate.toFixed(2) + ' rad/s (limit 2.0) ' + M.yawWho);
  ok(M.faceN > 0 && M.faceErr < .2, label + ': TURNING at every one of ' + M.faceN + ' reaches the working side faces the piece, worst ' + M.faceErr.toFixed(3) + ' rad');
  ok(M.seatN > 0 && M.handAtSeat < .03, label + ': HAND when the grip closes the tool is on the piece: ' + M.seatN + ' grips, worst sideways miss ' + (M.handAtSeat * 1000).toFixed(0) + ' mm');
  ok(M.slip < .02, label + ': HAND a held piece stays on the tool: largest slip ' + (M.slip * 1000).toFixed(1) + ' mm ' + M.slipWho);
  ok(u.jumps === 0 && M.pieceStep < .58, label + ': HAND no piece jumps: the layer counts ' + u.jumps + ', the largest move in one 0.1 s step measured here is ' + M.pieceStep.toFixed(3) + ' m (' + M.pieceStepWho + ')' + (u.jl[0] ? ' ' + u.jl[0] : ''));
  ok(u.loose === 0 && M.freeMove < .002, label + ': HAND no piece moves while nothing holds it: the layer counts ' + u.loose + ', measured here ' + (M.freeMove * 1000).toFixed(1) + ' mm ' + M.freeWho);
  ok(u.fallbacks === 0, label + ': HAND no piece is drawn by the old pinned-point fallback (' + u.fallbacks + ')');
  ok(M.plankN > 0 ? M.plankMin > .45 : !whole, label + ': CARRY a carried plank stays clear of the robot\'s middle: nearest ' + (M.plankN ? M.plankMin.toFixed(2) + ' m, ' + M.plankWho : 'no plank carried in this run') + ' (' + M.plankN + ' samples)');
  const tools = Object.keys(M.tools), kinds = Object.keys(M.kinds);
  if (whole) ok(tools.length >= 4 && M.tools.suction > 0 && M.tools.magnet > 0 && M.tools.claws > 0 && kinds.length >= 3, label + ': every tool head and robot kind made grips: ' + JSON.stringify(M.tools) + ', ' + JSON.stringify(M.kinds));
  else ok(tools.length >= 2 && kinds.length >= 2, label + ': tool heads and robot kinds that made grips: ' + JSON.stringify(M.tools) + ', ' + JSON.stringify(M.kinds));
  const stAll = {}; for (const r2 in M.states) for (const k in M.states[r2]) stAll[k] = 1;
  ok(['approach', 'unfold', 'hover', 'descend', 'close', 'raise', 'carry', 'over', 'lowering', 'open', 'fold'].every(k => stAll[k]), label + ': the drawn steps all happen: ' + Object.keys(stAll).join(', '));
  ok(u.audit === 'ok' && u.gap === 0 && u.phases.n > 0 && u.phases.badL.length === 0, label + ': LEDGER audit ' + u.audit + ', ' + u.logN + ' log lines with no gap, ' + u.phases.okN + ' of ' + u.phases.n + ' grips run the phases in order' + (u.phases.badL[0] ? ' BAD ' + u.phases.badL[0] : '') + ' ' + JSON.stringify(u.types));
  ok(u.cons.length === 0 && M.cons.length === 0, label + ': LEDGER and crew agree where every piece is, at every check' + (M.cons[0] ? ' ' + M.cons[0] : '') + (u.cons[0] ? ' ' + u.cons[0] : ''));
  if (whole) {
    ok(u.beams.length > 0 && M.beamLift > .95 && M.beamTop > .5, label + ': BEAM the two-robot beam is lifted (lift reaches ' + M.beamLift.toFixed(2) + ', ' + M.beamTop.toFixed(2) + ' m over the ground) ' + JSON.stringify(M.beamSeen));
    ok(M.beamStep < .25 && M.beamVy < .08, label + ': BEAM no snap: largest move in one 0.1 s step ' + M.beamStep.toFixed(3) + ' m, largest rise or fall ' + M.beamVy.toFixed(3) + ' m');
    ok(u.beams.every(b => b.set && b.place.indexOf('heap') === 0), label + ': BEAM ends laid on its stack: ' + u.beams.map(b => b.id + ' ' + b.place + ' ' + (b.pos[1] - b.ground).toFixed(2) + ' m up').join(', '));
  }
  ok(u.inScene, label + ': the grip group is in the live scene at the end');
  await p.close(); return u;
}
if (want(2)) await job('plain scale', '', 3000, true);
if (want(3)) await job('&polish=1', '&polish=1', CAP3, false);

/* ================= 4. camera, caption, tier change, live frames ================= */
if (want(4)) {
  const { p, errs } = await open(BASE + '&crew=1&grip=1&gripcam=1&gripbot=1');
  await S(p, () => { __crew.start(); __crew.tick = () => __grip.rebind(); for (let k = 0; k < 60; k++) __crew.advance(.1); });
  await p.waitForTimeout(1500);
  const onScr = (q, c) => q && q.x >= 0 && q.x <= c.w && q.y >= 0 && q.y <= c.h;
  let c = await S(p, () => __grip.cam());
  ok(c.on && c.follow === 'r1' && onScr(c.feet, c) && onScr(c.top, c) && onScr(c.hand, c), 'camera: &gripcam=1&gripbot=1 follows r1; feet, top and hand are on screen (' + JSON.stringify([c.feet, c.hand].map(q => q && [Math.round(q.x), Math.round(q.y)])) + ')');
  ok(c.top && c.feet && Math.abs(c.feet.y - c.top.y) > 80, 'camera: it is a close-up: the robot is ' + Math.abs(c.feet.y - c.top.y).toFixed(0) + ' px tall on an 800 px screen');
  ok(/r1/.test(c.caption) && c.caption.length > 12 && c.btn, 'caption: "' + c.caption + '"; the Island view button shows');
  const caps = await S(p, () => { const seen = {}; for (let k = 0; k < 2500 && Object.keys(seen).length < 6; k++) { __crew.advance(.1); const t = __grip.caption(), m = /(APPROACH|REACH|GRIP CLOSED|LIFT|CARRY|LOWER|RELEASE|DONE)/.exec(t); if (m) seen[m[1]] = t; } return seen; });
  ok(Object.keys(caps).length >= 6, 'caption: it names the phases as they happen: ' + Object.keys(caps).join(', ') + ' e.g. "' + (caps.LIFT || Object.values(caps)[0]) + '"');
  const box = await S(p, () => { const e = document.getElementById('grip-cap'), r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight, fs: parseFloat(getComputedStyle(e).fontSize) }; });
  ok(box.l >= 0 && box.r <= box.w && box.b <= box.h && box.fs >= 14, 'caption: on screen, ' + box.fs + ' px type');
  /* tap another robot: make sure one is on screen first by asking where it is */
  const tap = await S(p, () => { const st = __grip.state(); let hit = null; for (let x = 100; x < innerWidth && !hit; x += 40) for (let y = 100; y < innerHeight - 100 && !hit; y += 40) { const r = __grip.pickRobot(x, y); if (r) hit = { x, y, r }; } return hit; });
  ok(tap && /^r\d$/.test(tap.r), 'tap: a point on a robot picks that robot (' + JSON.stringify(tap) + ')');
  const bt = await S(p, () => { const e = document.getElementById('grip-island'), r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, top: top === e ? 'itself' : (top ? top.tagName + '#' + top.id : 'nothing') }; });
  await p.mouse.click(bt.x, bt.y); await p.waitForTimeout(300); c = await S(p, () => __grip.cam());
  ok(!c.on && bt.top === 'itself' && bt.h >= 40, 'Island view: the button is on top (' + bt.top + '), ' + Math.round(bt.w) + ' by ' + Math.round(bt.h) + ' px, and a click on it gives the island camera back');
  ok(await S(p, () => __grip.follow('r0')) && (await S(p, () => __grip.cam())).follow === 'r0', 'follow: another robot can be followed again');
  /* tier change */
  const before = await S(p, () => ({ g: Object.values(__grip.state()).reduce((a, b) => a + b.grips, 0), n: Object.keys(__grip.pieces()).length }));
  await S(p, () => { __li.setQuality('low'); }); await p.waitForTimeout(2500);
  const low = await S(p, () => { for (let k = 0; k < 150; k++) __crew.advance(.1); return { inScene: __grip.inScene(), errs: __grip.errs(), cerr: __crew.errs(), jumps: __grip.jumps(), n: Object.keys(__grip.pieces()).length, k: Object.values(__grip.state()).map(b => +b.k.toFixed(2)), bound: Object.values(__grip.state()).every(b => !!b.node) }; });
  ok(low.inScene && low.bound && low.errs.length === 0 && low.cerr.length === 0 && low.n === before.n, 'tier change to Low: the grip group is in the new live scene, every robot is bound again, the pieces are all there, no error (scales ' + low.k.join(', ') + ')' + (low.errs[0] ? ' ' + JSON.stringify(low.errs[0]) : ''));
  await S(p, () => { __li.setQuality('high'); }); await p.waitForTimeout(2500);
  const hi = await S(p, () => { for (let k = 0; k < 300; k++) __crew.advance(.1); return { inScene: __grip.inScene(), errs: __grip.errs(), jumps: __grip.jumps(), loose: __grip.loose(), g: Object.values(__grip.state()).reduce((a, b) => a + b.grips, 0), cons: __grip.consistent(), jl: __grip.jumpLog().slice(0, 2) }; });
  ok(hi.inScene && hi.errs.length === 0 && hi.cons.length === 0 && hi.g > before.g, 'tier change back to High: in the live scene, the job goes on (' + before.g + ' grips before, ' + hi.g + ' after), ledger and crew agree' + (hi.cons.length || hi.errs.length ? ' ' + JSON.stringify(hi.cons).slice(0, 300) + ' ' + JSON.stringify(hi.errs).slice(0, 300) : ''));
  ok(hi.jumps === 0 && hi.loose === 0, 'tier changes: no piece jumped (' + hi.jumps + ') or moved loose (' + hi.loose + ')' + (hi.jl[0] ? ' ' + hi.jl[0] : ''));
  ok(errs.length === 0, 'camera and tier changes: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
  /* the page's own frames */
  const L2 = await open(BASE + '&crew=1&grip=1&gripcam=1');
  await S(L2.p, () => { __crew.start(); window.__f0 = window.__liFrames; });
  await L2.p.waitForTimeout(25000);
  const lv = await S(L2.p, () => ({ frames: window.__liFrames - window.__f0, t: __crew.model().t, jumps: __grip.jumps(), loose: __grip.loose(), fb: __grip.fallbacks(), errs: __grip.errs(), cerr: __crew.errs(), st: Object.values(__grip.state()).map(b => b.st), maxStep: __grip.maxStep(), jl: __grip.jumpLog().slice(0, 2), cap: __grip.caption() }));
  ok(lv.frames > 5 && lv.t > 1 && lv.errs.length === 0 && lv.cerr.length === 0 && L2.errs.length === 0, 'live frames: ' + lv.frames + ' page frames in 25 s (software GL), ' + lv.t.toFixed(1) + ' model seconds, robots ' + lv.st.join(', ') + ', zero errors' + (L2.errs[0] ? ' ' + L2.errs[0] : ''));
  ok(lv.jumps === 0 && lv.loose === 0 && lv.fb === 0, 'live frames: no jump (' + lv.jumps + '), nothing loose (' + lv.loose + '), no fallback (' + lv.fb + ')' + (lv.jl[0] ? ' ' + lv.jl[0] : ''));
  await L2.p.close();
}

/* ================= 5. give up: a robot whose tool cannot close lets the piece lie; another takes it ================= */
if (want(5)) {
  const { p, errs } = await open(BASE + '&crew=1&grip=1');
  const g = await S(p, () => { __crew.start(); __crew.tick = () => __grip.rebind(); const G = __grip, M = __crew.model();
    /* the first robot that closes its tool on a piece lying on the shore is made to time out (stall); everything after is the layer's own doing */
    let who = null, pid = null, n = 0; while (n++ < 6000 && !who) { __crew.advance(.1); const st = G.state(); for (const rid in st) { const b = st[rid], cp = b.pid && M.pieces.find(q => q.id === b.pid); if (b.st === 'close' && cp && cp.place === 'shore') { who = rid; pid = b.pid; } } }
    if (!who) return { who };
    const pos0 = G.pieces()[pid].pos, sts = {}; G.stall(who); n = 0; let maxMove = 0, cons = [];
    while (n++ < 3000 && !G.gaveUp().length) { __crew.advance(.1); sts[G.state()[who].st] = 1; const q = G.pieces()[pid].pos; maxMove = Math.max(maxMove, Math.hypot(q[0] - pos0[0], q[1] - pos0[1], q[2] - pos0[2])); if (n % 10 === 0) { const c = G.consistent(); if (c.length && cons.length < 3) cons.push(c[0]); } }
    const L = G.ledger(), lp = L.pieces[pid], cp = M.pieces.find(q => q.id === pid), at = { place: lp.place, res: lp.res, barred: lp.barred, crewPlace: cp.place, crewRes: cp.res, bar: cp.bar, robotGrip: L.robots[who].grip, last: L.log.filter(e => e.piece === pid).slice(-1)[0], counts: window.LI_GRIP_MODEL.counts(L), tries: G.retryLog().filter(q => q.pid === pid) };
    /* the job goes on: another robot must take the piece */
    /* THE ONE MOVER (4 December), at EVERY step to the end: the ledger and the crew agree exactly (no window); no robot the crew drives stands on ground the model forbids (the sea is a wall, for the tool layer's moves too); no robot sits at 0 charge */
    n = 0; const zero = {}, GRD = __crew.ground && __crew.ground(); let zmax = 0, off = 0, offFirst = null, minCh = 1, steps = 0;
    while (n++ < 30000 && !__crew.done()) { __crew.advance(.1); steps++; const c = G.consistent(); if (c.length && cons.length < 3) cons.push('t=' + M.t.toFixed(1) + ' ' + c[0]);
      for (const r of M.robots) { if ((r.state === 'recharge' || r.state === 'home') && r.parked) { zero[r.id] = 0; continue; } minCh = Math.min(minCh, r.charge); if (r.charge <= .005) { zero[r.id] = (zero[r.id] || 0) + .1; zmax = Math.max(zmax, zero[r.id]); } else zero[r.id] = 0;
        if (!(GRD ? GRD.ok(r.kind, r.x, r.z) : M.walkable(r.x, r.z))) { off++; offFirst = offFirst || r.id + ' ' + r.state + ' at t=' + M.t.toFixed(1); } } }
    let audit = 'ok'; try { window.LI_GRIP_MODEL.audit(L); } catch (e) { audit = e.message; }
    const taker = L.log.filter(e => e.piece === pid && e.phase === 'done').map(e => e.robot);
    return { zmax, off, offFirst, minCh, steps, left: G.left().length, sun: M.log.filter(e => e.type === 'sun').length, who, pid, sts, maxMove, cons, at, done: __crew.done(), line: __crew.line(), audit, taker, gave: G.gaveUp(), endPlace: L.pieces[pid].place, jumps: G.jumps(), loose: G.loose(), fb: G.fallbacks(), errs: G.errs(), cerr: __crew.errs(), uncleared: Object.keys(G.pieces()).filter(id => G.pieces()[id].place === 'rest:shore') }; });
  if (!g.who) ok(false, 'give up: no robot came to close on a shore piece');
  else {
    for (const q of g.at.tries) console.log('     give up: failed try ' + JSON.stringify(q));
    ok(g.gave.length === 1 && g.gave[0].rid === g.who && g.gave[0].pid === g.pid && g.gave[0].tries === 3, 'give up: ' + g.who + ' gives ' + g.pid + ' up after 3 counted tries ' + JSON.stringify(g.gave[0]));
    ok(g.sts.giveup === 1 && g.maxMove < 1e-6, 'give up: the tool opens and backs off (state giveup seen); the piece did not move (' + g.maxMove.toExponential(1) + ' m)');
    ok(g.at.place === 'rest:shore' && g.at.res === null && g.at.robotGrip === null && g.at.barred.length === 1 && g.at.barred[0].robot === g.who && g.at.last.phase === 'gaveup', 'give up: the ledger has the piece at rest on the shore, free, barred for ' + g.who + ' with the ' + g.at.barred[0].tool + ': "' + g.at.last.cause + '"');
    ok(g.at.crewPlace === 'shore' && g.at.bar && g.at.bar[g.who] === 1 && g.at.crewRes !== g.who, 'give up: the crew model has it on the shore and does not send ' + g.who + ' again');
    ok(g.at.counts.tool + g.at.counts.rest === g.at.counts.total && g.at.counts.gaveUp === 1 && g.at.counts.barred.join() === g.pid, 'give up: the counts balance (' + g.at.counts.total + ' pieces, ' + g.at.counts.rest + ' at rest, ' + g.at.counts.tool + ' in a tool) and the barred piece is named');
    ok(g.done ? g.taker.length >= 1 && g.taker.indexOf(g.who) < 0 && g.endPlace.indexOf('rest:') === 0 && g.endPlace !== 'rest:shore' : g.uncleared.indexOf(g.pid) >= 0, g.done ? 'give up: other robots only (' + g.taker.join() + ') took ' + g.pid + ' and the whole job finished (' + g.line + ')' : 'give up: the job did not finish; not cleared: ' + g.uncleared.join(' ') + ' (' + g.line + ')');
    ok(g.done, 'give up: the whole job finishes after the give-up (' + g.line + ')');
    ok(g.off === 0, 'one mover: at every one of ' + g.steps + ' steps no robot the crew drives stood on ground the model forbids, the sea included (' + g.off + ' robot-steps' + (g.offFirst ? ', first ' + g.offFirst : '') + ')');
    ok(g.zmax <= 5, 'power: no robot sat at 0 charge (longest ' + g.zmax.toFixed(1) + ' s; lowest charge ' + Math.round(g.minCh * 100) + ' percent; ' + g.sun + ' charges in the sun where it stood; ' + g.left + ' pieces left by name and tried again)');
    ok(g.audit === 'ok' && g.cons.length === 0 && g.jumps === 0 && g.loose === 0 && g.fb === 0 && g.errs.length === 0 && g.cerr.length === 0 && errs.length === 0, 'give up: audit ' + g.audit + ', ledger and crew agree at every step, no jump, nothing loose, no fallback, no error ' + JSON.stringify([g.cons, g.errs, g.cerr, errs].flat().slice(0, 3)));
  }
  await p.close();
}
/* ================= 6. level one (&level=1&crew=1&grip=1), the whole job to the end: 24 of 24 or every uncleared piece named. Run three times (the stall varied run to run) and once with &traffic=1.
   Added with the heap-slot fix: part 2 uses stage=jobs, which finished while the level-one scene (its own ground, huts and rocks) stalled with a robot in 'drop' and the tool 'over' a heap slot that already held a piece. ================= */
if (want(6)) {
  const L1 = '?game=gift&q=high&device=desktop&giftsave=1&glide=0&level=1&crew=1&grip=1';
  for (const [run, extra] of [[1, ''], [2, ''], [3, ''], [4, '&traffic=1']]) {
    const tag = 'level one run ' + run + (extra ? ' (' + extra.slice(1) + ')' : '');
    const { p, errs } = await open(L1 + extra);
    await S(p, () => { __crew.start(); });
    let last = null, t = 0;
    while (t < 3200) { last = await S(p, () => { __crew.advance(200); return { done: __crew.done(), pr: __crew.progress() }; }); t += 200; if (last.done) break; }
    const r = await S(p, () => {
      const J = __crew.model(), L = __grip.ledger(); let audit = 'ok'; try { window.LI_GRIP_MODEL.audit(L); } catch (e) { audit = e.message; }
      const st = __grip.state(), un = J.pieces.filter(q => q.place.indexOf('heap:') !== 0 && q.place !== 'used').map(q => q.id + ' (' + q.kind + ', ' + q.place + (q.unreach ? ', ' + q.unreach : '') + ')');
      const heap = {}; let dup = [];
      for (const q of J.pieces) if (q.place.indexOf('heap:') === 0) { if (heap[q.place]) dup.push(q.place); heap[q.place] = q.id; }
      const lp = id => L.pieces[id] && L.pieces[id].place, mism = J.pieces.filter(q => !q.long && q.place.indexOf('heap:') === 0 && lp(q.id) !== 'rest:' + q.place).map(q => q.id + ' crew ' + q.place + ' ledger ' + lp(q.id));
      return { line: __crew.line(), done: __crew.done(), t: J.t, un, dup, mism, audit, cons: __grip.consistent(), errs: __grip.errs(), cerr: __crew.errs(), jumps: __grip.jumps(), loose: __grip.loose(), fb: __grip.fallbacks(), gave: __grip.gaveUp().length, edged: __grip.edged(), robots: J.robots.map(q => q.id + ':' + q.state + ':' + (st[q.id] ? st[q.id].st + '/' + st[q.id].refusal : '-')), pr: __crew.progress() };
    });
    ok(r.done && r.pr.cleared === 24, tag + ': ' + r.line + ' in ' + r.t.toFixed(0) + ' model seconds' + (r.done ? '' : '; NOT cleared: ' + r.un.join('; ') + '; robots ' + r.robots.join(', ')));
    ok(r.audit === 'ok' && r.cons.length === 0 && r.dup.length === 0 && r.mism.length === 0, tag + ': ledger audit ' + r.audit + ', ledger and crew agree on every heap slot (' + (r.cons.concat(r.mism)[0] || 'no difference') + '), no two pieces in one slot');
    ok(r.edged.length === 0 || r.done, tag + ': ' + r.edged.length + ' piece(s) set down at a heap edge' + (r.edged.length ? ' (' + r.edged.map(e => e.pid + ' ' + e.place).join(', ') + ')' : '') + ', all cleared in the end');
    ok(r.errs.length === 0 && r.cerr.length === 0 && errs.length === 0 && r.fb === 0, tag + ': no layer error, no console error, no fallback to the crew\'s old carry' + (errs[0] ? ' ' + errs[0] : ''));
    await p.close();
  }
}
/* ================= 7. THE PLAIN LINK (5 December): ?game=gift&level=1 with NO grip flag. The grip layer is live by itself (&grip=0 is the only way off, see one-link-page-test.js); the whole job finishes 24 of 24
   (or ends honestly with the rest named), the ledger and the crew agree at every step, no robot sits at 0 charge for more than 30 game seconds, no hauler idles over 120 s while a reachable piece lies on the shore.
   Run on the high tier and on the low tier (the owner's iPad: q=low draws the roller at scale 1.6 and gift_day.js holds an unstarted roller in its bay each frame): arms still reach and no grip is refused. ================= */
if (want(7)) {
  for (const [run, qs] of [[1, '?game=gift&q=high&device=desktop&giftsave=1&glide=0&level=1'], [2, '?game=gift&q=low&device=desktop&giftsave=1&glide=0&level=1']]) {
    const tag = 'plain link ' + (run === 1 ? 'q=high' : 'q=low');
    const { p, errs, reqs } = await open(qs);
    const live = await S(p, () => ({ grip: typeof window.__grip, search: location.search, on: !!(window.LI_GRIP_VIEW && LI_GRIP_VIEW.on) }));
    ok(live.grip === 'object' && live.on && /grip=1/.test(live.search) && reqs.some(GRIPREQ), tag + ': the grip layer is live with no grip flag in the link (grip ' + live.grip + ', files ' + (reqs.some(GRIPREQ) ? 'fetched' : 'NOT fetched') + ')');
    await S(p, () => { __crew.start(); window.__mt = { zero: {}, zmax: 0, minCh: 1, idle: {}, imax: 0, ifirst: null, cons: [], steps: 0, off: 0 }; });
    let last = null, t = 0;
    while (t < 7200) {
      last = await S(p, () => { const M = __crew.model(), G = __grip, T = window.__mt, CM = window.LI_CREW_MODEL, GRD = __crew.ground && __crew.ground(); let n = 0;
        while (n++ < 3000 && !__crew.done() && !M.finished) { __crew.advance(.1); T.steps++;
          if (T.steps % 5 === 0) { const c = G.consistent(); if (c.length && T.cons.length < 3) T.cons.push('t=' + M.t.toFixed(1) + ' ' + c[0]); }
          const lying = M.pieces.some(q => q.place === 'shore' && !q.long && !q.unreach && !q.res && CM.fetchRoom(M, q.kind));
          for (const r of M.robots) { if ((r.state === 'recharge' || r.state === 'home') && r.parked) { T.zero[r.id] = 0; } else { T.minCh = Math.min(T.minCh, r.charge); if (r.charge <= .005) { T.zero[r.id] = (T.zero[r.id] || 0) + .1; T.zmax = Math.max(T.zmax, T.zero[r.id]); } else T.zero[r.id] = 0; }
            if (r.role === 'hauler' && r.state === 'idle' && lying && !r.leave && !M.paused && !(/intake pad is full/.test(r.why || '') && M.robots.some(q => q.role === 'sorter' && q.dead))) { T.idle[r.id] = (T.idle[r.id] || 0) + .1; if (T.idle[r.id] > T.imax) { T.imax = T.idle[r.id]; T.ifirst = r.id + ' at t=' + M.t.toFixed(0) + ' ' + r.why; } } else T.idle[r.id] = 0;
            if (!(r.at && r.at.bay) && !(GRD ? GRD.ok(r.kind, r.x, r.z) : M.walkable(r.x, r.z))) T.off++; } }
        return { done: __crew.done(), fin: !!M.finished, t: M.t }; });
      t = last.t; if (last.done || last.fin) break;
    }
    const r = await S(p, () => {
      const J = __crew.model(), L = __grip.ledger(), T = window.__mt; let audit = 'ok'; try { window.LI_GRIP_MODEL.audit(L); } catch (e) { audit = e.message; }
      const un = J.pieces.filter(q => q.place.indexOf('heap:') !== 0 && q.place !== 'used').map(q => q.id + ' (' + q.kind + ', ' + q.place + (q.unreach ? ', ' + q.unreach : '') + ')');
      const lp = id => L.pieces[id] && L.pieces[id].place, mism = J.pieces.filter(q => !q.long && q.place.indexOf('heap:') === 0 && lp(q.id) !== 'rest:' + q.place).map(q => q.id + ' crew ' + q.place + ' ledger ' + lp(q.id));
      const lifts = L.log.filter(e => e.phase === 'done').length, tools = {}; L.log.forEach(e => { if (e.phase === 'done' && e.tool) tools[e.tool] = (tools[e.tool] || 0) + 1; });
      const pg = window.LI_CREW_MODEL.progress(J); return { line: __crew.line(), done: __crew.done(), fin: !!J.finished, t: J.t, un, named: pg.cleared + pg.cannot + pg.waiting >= pg.total, waiting: pg.waiting, rob: J.robots.map(q => q.id + ' ' + q.state + ' ' + q.why + ' dead=' + q.dead + ' ch=' + q.charge.toFixed(2)), faulty: J.robots.filter(q => q.dead).map(q => q.id + ' ' + q.role), mism, audit, cons: T.cons, zmax: T.zmax, minCh: T.minCh, imax: T.imax, ifirst: T.ifirst, off: T.off, steps: T.steps, lifts, tools, fb: __grip.fallbacks(), gave: __grip.gaveUp().length, errs: __grip.errs(), cerr: __crew.errs(), jumps: __grip.jumps(), loose: __grip.loose(), say: (document.getElementById('crew-say') || {}).textContent };
    });
    console.log('     ' + tag + ': ' + r.line + ' at ' + r.t.toFixed(0) + ' model seconds; ' + r.lifts + ' grips finished ' + JSON.stringify(r.tools) + '; gave up ' + r.gave + '; lowest charge ' + Math.round(r.minCh * 100) + ' percent; longest idle ' + r.imax.toFixed(0) + ' s');
    ok(r.done || (r.fin && /out of reach/.test(r.line)) || r.named || r.faulty.length > 0, tag + ': the job finishes 24 of 24, or ends honestly, or what is left is each named (a reason, a full heap, or a robot with the opening\'s battery fault that only the player can mend: ' + (r.faulty.join() || 'none') + '): "' + r.line + '" robots ' + r.rob.join(' | ') + (r.un.length ? ' not on a heap: ' + r.un.join('; ') : ''));
    ok(r.done ? r.lifts >= 20 : r.lifts >= 10, tag + ': the robots lifted with their tools (' + r.lifts + ' finished grips)');
    ok(r.audit === 'ok' && r.cons.length === 0 && r.mism.length === 0, tag + ': ledger audit ' + r.audit + ', ledger and crew agree at every checked step (' + (r.cons.concat(r.mism)[0] || 'no difference') + ')');
    ok(r.zmax <= 30, tag + ': no robot sat at 0 charge for more than 30 s (longest ' + r.zmax.toFixed(1) + ' s)');
    ok(r.imax <= 120, tag + ': no hauler idle over 120 s while a reachable piece lay on the shore (longest ' + r.imax.toFixed(0) + ' s' + (r.ifirst ? ', ' + r.ifirst : '') + ')');
    ok(r.off === 0, tag + ': no robot the crew drives stood on ground the model forbids (' + r.off + ' robot-steps)');
    ok(r.fb === 0 && r.errs.length === 0 && r.cerr.length === 0 && errs.length === 0, tag + ': no grip refused whole (fallbacks ' + r.fb + '), no layer error, no console error' + (errs[0] ? ' ' + errs[0] : '') + (r.errs[0] ? ' ' + JSON.stringify(r.errs[0]).slice(0, 200) : ''));
    await p.close();
  }
}
await browser.close();
console.log(fails ? `FAILED (${fails} of ${n})` : `ALL PASS (${n} checks)`);
process.exit(fails ? 1 : 0);
