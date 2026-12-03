/* THE CREW (&crew=1), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/crew-page-test.js [only=1,2,3,4]      (do NOT run from a directory whose path contains "story")
   1 flag OFF is unchanged: no crew script or global, zero console errors, the default look page keeps hash 8d962c0c and 88,790 triangles, &crew=1 on a look page (no gift) loads nothing, &custody=1 loads no crew code
   2 flag ON: zero console errors, the pieces are tracked objects (id, kind, one place), three robots with roles hauler, hauler, sorter
   3 the job runs on the camp robots: every step stock == pieces on heaps (page stock minus its start value), pieces all accounted for, no piece taken twice, robots keep apart, nothing faster than its speed;
     at the end every piece is on the heap of its kind, the physical heaps and the crew's drawn pieces add up to the stock
   4 the end: the card, the build choice (the game's build card; the menu with &menu=1) */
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
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0';
async function open(qs) {
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = [], reqs = []; const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  p.setDefaultTimeout(600000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); }
  return { p, errs, reqs };
}
const S = (p, f, a) => p.evaluate(f, a);

/* ================= 1. flag off ================= */
if (want(1)) {
  const { p, errs, reqs } = await open(BASE);
  await p.waitForTimeout(4000);
  const r = await S(p, () => ({ L: typeof window.LI_CREW, M: typeof window.LI_CREW_MODEL, h: typeof window.__crew, scripts: [...document.scripts].map(s => s.src).filter(s => /crew|team\/team/.test(s)).length, gerr: __gift.err(), hud: !!document.getElementById('crew-hud'), drawn: typeof window.__crewDrawn, robots: __li.campstart.rt().sim().robots.map(r => r.state) }));
  ok(r.L === 'undefined' && r.M === 'undefined' && r.h === 'undefined' && r.scripts === 0 && r.drawn === 'undefined', 'flag off: no crew script, no crew global, no team script');
  ok(!reqs.some(u => /crew|team\/team/.test(u)), 'flag off: nothing is requested for the crew');
  ok(errs.length === 0 && r.gerr.length === 0 && !r.hud, 'flag off: zero console errors, no gift error, no crew line' + (errs[0] ? ' ' + errs[0] : ''));
  ok(r.robots.every(s => s !== 'task'), 'flag off: no camp robot is lent out to a crew (' + r.robots.join(',') + ')');
  await p.close();
  const c = await open('?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&custody=1&glide=0'); const rc = await S(c.p, () => ({ L: typeof window.LI_CREW, cu: !!(window.LI_CUSTODY && window.LI_CUSTODY.page) })); ok(rc.L === 'undefined' && c.errs.length === 0, '&custody=1 without &crew=1: no crew code, zero console errors (custody present: ' + rc.cu + ')'); await c.p.close();
  const o = await open('?ui=0&q=high&seed=1122&crew=1'); const r2 = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, L: typeof window.LI_CREW })); ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.L === 'undefined', 'a look page (not a gift page) with &crew=1: hash ' + r2.hash + ', ' + r2.tris + ' triangles, no crew code'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122'); const r3 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r3.hash === '8d962c0c' && r3.tris === 88790, 'the default look page: hash ' + r3.hash + ', ' + r3.tris + ' triangles'); await o2.p.close();
}

/* ================= 2 + 3 + 4. flag on ================= */
let st = null;
if (want(2) || want(3) || want(4)) {
  const { p, errs, reqs } = await open(BASE + '&crew=1');
  const hasCrew = await S(p, () => typeof window.__crew);
  ok(hasCrew === 'object', 'flag on: the crew layer is loaded');
  ok(reqs.some(u => /crew_model\.js/.test(u)) && reqs.some(u => /team\/team\.js/.test(u)), 'flag on: the model and the team ledger are the files that load');
  const s0 = await S(p, () => { __crew.start(); const c = __crew; const pl = c.plan(); return { started: c.started(), why: c.why(), n: pl && pl.junk.length, ids: pl && new Set(pl.junk.map(j => j.id)).size, kinds: pl && pl.junk.reduce((a, j) => { a[j.kind] = (a[j.kind] || 0) + 1; return a; }, {}), long: pl && pl.junk.filter(j => j.long).length, map: c.map(), base: Object.assign({}, __gift.state().stock) }; });
  ok(s0.started, 'flag on: the job starts (' + s0.why + ')');
  ok(s0.n >= 12 && s0.ids === s0.n, 'the pieces are tracked objects: ' + s0.n + ' pieces, ' + s0.ids + ' distinct ids, kinds ' + JSON.stringify(s0.kinds) + ', long beams ' + s0.long);
  ok(s0.map.length >= 3 && s0.map.filter(m => m.crew === 'hauler').length >= 2 && s0.map.filter(m => m.crew === 'sorter').length === 1, 'three or more robots with different roles: ' + s0.map.map(m => m.id + ' ' + m.crew).join(', '));
  const camp = await S(p, () => __li.campstart.rt().sim().robots.map(r => ({ state: r.state, kind: r.kind })));
  /* run it, every half second checked from outside the model */
  const run = await S(p, () => {
    const c = __crew, M = window.LI_CREW_MODEL, J = c.model(), bad = [], base = Object.assign({}, __gift.state().stock), sim = __li.campstart.rt().sim();
    let steps = 0, minSep = 1e9, maxV = 0, lent = 0, claimsDup = 0, lastPos = sim.robots.map(r => ({ x: r.x, z: r.z })), sawHeapDraw = 0;
    const KINDS = M.KINDS;
    while (!J.done && J.t < 3600 && steps < 9000) {
      c.advance(.5); steps++;
      const st = __gift.state().stock, cn = M.counts(J), pr = c.progress();
      KINDS.forEach(k => { if ((st[k] || 0) - (base[k] || 0) !== cn.byHeap[k]) bad.push('t' + J.t.toFixed(0) + ' stock ' + k + ' ' + ((st[k] || 0) - (base[k] || 0)) + ' != heap ' + cn.byHeap[k]); });
      if (cn.shore + cn.hand + cn.team + cn.intake + cn.heap !== cn.total) bad.push('t' + J.t.toFixed(0) + ' pieces not all accounted for');
      try { M.audit(J); } catch (e) { bad.push('t' + J.t.toFixed(0) + ' ' + e.message); }
      const ids = new Set(), seenHand = {}; J.pieces.forEach(q => { if (ids.has(q.id)) bad.push('dup id'); ids.add(q.id); });
      sim.robots.forEach((r, i) => { if (r.state === 'task') lent++; const d = Math.hypot(r.x - lastPos[i].x, r.z - lastPos[i].z); maxV = Math.max(maxV, d / .5 / r.v); lastPos[i] = { x: r.x, z: r.z }; for (let j = i + 1; j < sim.robots.length; j++) { const o = sim.robots[j]; minSep = Math.min(minSep, Math.hypot(r.x - o.x, r.z - o.z)); } });
      if (bad.length > 6) break;
    }
    const claims = {}; J.log.filter(e => e.type === 'claim' && e.robot !== J.robots.find(r => r.role === 'sorter').id).forEach(e => { claims[e.piece] = (claims[e.piece] || 0) + 1; }); claimsDup = Object.keys(claims).filter(k => claims[k] > 1).length;
    return { steps, t: J.t, done: J.done, bad: bad.slice(0, 6), minSep, maxV, lent, claimsDup, counts: M.counts(J), stock: Object.assign({}, J.stock), gstock: Object.assign({}, __gift.state().stock), base, teamJobs: J.teams.length, teamDone: J.teams.filter(t => t.done).length, ledger: J.ledger ? J.ledger.log().filter(e => e.type === 'phase').length : 0, refused: J.refused, errs: c.errs(), line: c.line(), text: c.text() };
  });
  ok(run.bad.length === 0, 'EVERY half second: stock - start value == pieces on heaps, all pieces accounted for, audit clean (' + run.steps + ' checks, ' + run.t.toFixed(0) + ' s of play)' + (run.bad[0] ? ': ' + run.bad.join(' | ') : ''));
  ok(run.done, 'the three robots clear all ' + run.counts.total + ' pieces: ' + run.line);
  const c = run.counts; ok(c.heap === c.total && c.shore === 0 && c.hand === 0 && c.team === 0 && c.intake === 0, 'every piece is on a heap, none on the shore, in a hand or on the pad: ' + JSON.stringify({ shore: c.shore, hand: c.hand, intake: c.intake, heap: c.heap }));
  const KS = ['planks', 'rope', 'glass', 'metal'];
  ok(KS.every(k => run.gstock[k] - run.base[k] === c.byKind[k] && run.stock[k] === c.byKind[k]), 'the game stock rose by exactly the pieces of each kind: ' + JSON.stringify(KS.map(k => [k, run.gstock[k] - run.base[k], c.byKind[k]])));
  ok(run.claimsDup === 0, 'no piece was taken by two haulers');
  ok(run.minSep >= 1.0, 'the camp robots kept apart: closest ' + run.minSep.toFixed(2) + ' m between robot centres');
  ok(run.maxV <= 1.02 || run.teamJobs > 0 && run.maxV <= 1.2, 'no camp robot moved faster than its speed (peak ' + run.maxV.toFixed(2) + ' x v)');
  ok(run.lent > 0, 'the work ran on the camp robots (sim state task seen ' + run.lent + ' times)');
  ok(run.teamJobs === 0 || (run.teamDone === run.teamJobs && run.ledger === 8 * run.teamJobs), 'team carry: ' + run.teamJobs + ' long piece(s) carried by two robots through the team ledger (' + run.ledger + ' phase lines, 8 per job)');
  ok(run.errs.length === 0 && errs.length === 0, 'zero console errors and no crew error' + (errs[0] ? ' ' + errs[0] : '') + (run.errs[0] ? ' ' + run.errs[0] : ''));
  /* the heap picture: physical.js draws the stock minus what the crew draws; the crew draws its pieces on the same heaps */
  const pic = await S(p, () => { __gift.phys(); const ph = LI_PHYS.page; ph.tick(.05); ph.tick(.05); const hp = ph.state().counts.heaps, v = __crew.view(), st = __gift.state().stock, crewN = LI_CREW_MODEL && __crew.model().heaps; return { hp, v, st, crewN: Object.fromEntries(Object.keys(crewN).map(k => [k, crewN[k].n])), line: __crew.hud(), text: __crew.text() }; });
  ok(['planks', 'rope', 'glass', 'metal'].every(k => pic.hp[k] + pic.crewN[k] === Math.min(pic.st[k], 99)), 'heap picture: physical.js draws the older stock, the crew draws its pieces on the same heap: ' + JSON.stringify(['planks', 'rope', 'glass', 'metal'].map(k => [k, pic.hp[k], pic.crewN[k], pic.st[k]])));
  ok(/Cleared \d+ of \d+/.test(pic.line || ''), 'the progress line reads: ' + pic.line);
  /* the end: the card and the build choice */
  const card = await S(p, () => ({ text: __gift.cardText(), cardOpen: !!__gift.card(), toast: __gift.toast() }));
  ok(/shore is clear/i.test(card.text) || /shore is clear/i.test(card.toast || ''), 'the game says the shore is clear: "' + (card.text || card.toast).slice(0, 80).replace(/\s+/g, ' ') + '"');
  const click = await S(p, () => __gift.clickBtn('Choose what to build'));
  const after = await S(p, () => ({ text: __gift.cardText() }));
  ok(click && /build|cottage|cistern|jetty|hide|kiosk/i.test(after.text), 'the button offers the build choice (the game\'s own build card): "' + after.text.slice(0, 80).replace(/\s+/g, ' ') + '"');
  st = run;
  await p.close();
}
if (want(4)) {
  const { p, errs } = await open(BASE + '&crew=1&menu=1&crewn=8');
  const r = await S(p, () => { __crew.start(); const c = __crew, J = c.model(); let k = 0; while (!J.done && k++ < 4000) c.advance(1); return { done: J.done, n: J.pieces.length, line: c.line() }; });
  ok(r.done && r.n === 8, 'a short job (crewn=8) finishes: ' + r.line);
  const click = await S(p, () => __gift.clickBtn('Choose what to build'));
  await p.waitForTimeout(800);
  const menu = await S(p, () => ({ open: !!(window.LI_MENU && window.LI_MENU.state && window.LI_MENU.state().open), txt: (document.body.innerText || '').slice(0, 4000) }));
  ok(click, 'with &menu=1 the clear card offers the build choice');
  ok(menu.open || /NOW|Build|Now/.test(menu.txt), 'with &menu=1 the menu (menu.js) opens: ' + (menu.open ? 'LI_MENU open' : 'text has the menu'));
  ok(errs.length === 0, 'with &menu=1: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
}
await browser.close();
console.log((fails ? 'FAIL ' : 'PASS ') + (n - fails) + ' of ' + n);
process.exit(fails ? 1 : 0);
