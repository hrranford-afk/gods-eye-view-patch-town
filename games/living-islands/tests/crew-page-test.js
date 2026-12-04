/* THE CREW (&crew=1), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/crew-page-test.js [only=1,2,3,4]      (do NOT run from a directory whose path contains "story" or "crew"; it is slow: allow 30 minutes)
   1 flag OFF is unchanged: no crew script or global, zero console errors, the default look page keeps hash 8d962c0c and 88,790 triangles, &crew=1 on a look page (no gift) loads nothing, &custody=1 loads no crew code
   2 flag ON: zero console errors, the pieces are tracked objects (id, kind, one place), three robots with roles hauler, hauler, sorter
   3 the job runs on the camp robots. EVERY half second: game stock - start value == pieces counted in (by id) == pieces on heaps; heap things == stock; all pieces accounted for against the count
     made at placement; the model's audit; robots never closer than 1.3 m (the one separation number); nothing faster than its speed.
     RELOAD in mid-job (pieces in hands, on the pad, on heaps): the same pieces at the same places, the same stock; then the job runs to the end. At least one long timber is carried by a team.
     A build takes a plank: the top piece leaves the heap by id, the picture and the stock agree. RELOAD after the end: nothing is back on the shore, the stock is unchanged.
     A DAMAGED save (a heap piece put back on the shore): the crew refuses to start, the stock is unchanged.
   4 a short job (crewn=8): NIGHT: the robots finish what they hold and go home, nothing moves; the stock CAP: a piece that does not fit waits on the shore, the player is told, none is lost;
     the end card and the build choice (the menu with &menu=1)
   5 &level=1&crew=1, no taps: the first crew robot leaves its bay for a piece within 10 s (game time, counted from the scene being ready), on a fresh load and on a reload from the save
   6 &level=1&crew=1: the stalled (off, faulty) robot is never lent or walked, even after 200 s of game time, and the slow player still finishes the battery goal; an explicit order equal to the opening's seed is the player's */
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
const SEP_RULE = 1.3;   /* the one separation number: crew_model.js C.HARD, audit(), test_crew.js, CREW.md */
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0';
const CREW = BASE + '&weather=fair&crew=1';
const RELOAD = '?game=gift&q=high&device=desktop&giftsave=1&glide=0&weather=fair&crew=1';   /* no &stage=: the game loads its own save, as a player's reload does */
async function load(p, qs) {
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); }
}
async function open(qs, init) {
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = [], reqs = []; const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  p.setDefaultTimeout(900000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('request', r => reqs.push(r.url()));
  if (init) await p.addInitScript(init);
  await load(p, qs);
  return { p, errs, reqs };
}
const S = (p, f, a) => p.evaluate(f, a);
const settled = p => p.waitForFunction(() => { if (!window.__crew) return false; try { __crew.start(); } catch (e) { } return __crew.started() || __crew.broken(); }, null, { timeout: 300000, polling: 500 }).catch(() => { });
const RANK = pl => /^shore/.test(pl) ? 0 : /^(hand|team|intake)/.test(pl) ? 1 : /^heap/.test(pl) ? 2 : 3;
const KS = ['planks', 'rope', 'glass', 'metal'];

/* the run, checked every half second from outside the model. o = { base: the game's stock when the job began, total: pieces placed, maxT, stopMid: stop at a moment with pieces in hands, on the pad and on heaps } */
const runFn = (o) => {
  const c = __crew, M = window.LI_CREW_MODEL, J = c.model(), bad = [], sim = __li.campstart.rt().sim(), KINDS = M.KINDS, t0 = J.t;
  let steps = 0, minSep = 1e9, maxV = 0, lent = 0, lastPos = sim.robots.map(r => ({ x: r.x, z: r.z })), stopped = false;
  while (!J.done && J.t - t0 < o.maxT && steps < 9000) {
    c.advance(.5); steps++;
    const st = __gift.state().stock, cn = M.counts(J), cr = M.credited(J);
    KINDS.forEach(k => {
      if ((st[k] || 0) - (o.base[k] || 0) !== cr[k]) bad.push('t' + J.t.toFixed(0) + ' stock ' + k + ' rose by ' + ((st[k] || 0) - (o.base[k] || 0)) + ' but ' + cr[k] + ' pieces were counted in');
      if (cr[k] !== cn.byHeap[k] + J.used[k]) bad.push('t' + J.t.toFixed(0) + ' ' + k + ': ' + cn.byHeap[k] + ' on the heap but ' + cr[k] + ' counted');
      const v = M.heapView(J, k); if (v.x.length + v.n !== (st[k] || 0)) bad.push('t' + J.t.toFixed(0) + ' the ' + k + ' heap holds ' + (v.x.length + v.n) + ' counted things for a stock of ' + st[k]);
    });
    if (cn.shore + cn.hand + cn.team + cn.intake + cn.heap + cn.used !== o.total || J.pieces.length !== o.total || J.made !== o.total) bad.push('t' + J.t.toFixed(0) + ' pieces not all accounted for: ' + JSON.stringify(cn));
    try { M.audit(J); } catch (e) { bad.push('t' + J.t.toFixed(0) + ' ' + e.message); }
    for (let a = 0; a < J.robots.length; a++) for (let b = a + 1; b < J.robots.length; b++) { const A = J.robots[a], B = J.robots[b]; if (A.parked || B.parked) continue; if (A.team && A.team === B.team && J.teams.find(T => T.id === A.team).phase !== 'walk') continue; minSep = Math.min(minSep, Math.hypot(A.x - B.x, A.z - B.z)); }
    sim.robots.forEach((r, i) => { if (r.state === 'task') { lent++; const d = Math.hypot(r.x - lastPos[i].x, r.z - lastPos[i].z); maxV = Math.max(maxV, d / .5 / r.v); } lastPos[i] = { x: r.x, z: r.z }; });
    if (bad.length > 6) break;
    if (o.stopMid && J.t - t0 >= 100 && cn.hand + cn.team > 0 && cn.heap > 0 && cn.shore > 0) { stopped = true; break; }
  }
  const hc = {}; J.log.filter(e => e.type === 'claim' && (M.robotOf(J, e.robot) || {}).role !== 'sorter').forEach(e => { hc[e.piece] = (hc[e.piece] || 0) + 1; });
  return { steps, t: J.t, done: J.done, stopped, bad: bad.slice(0, 6), minSep, maxV, lent, counts: M.counts(J), stock: Object.assign({}, J.stock), gstock: Object.assign({}, __gift.state().stock), credited: M.credited(J),
    places: J.pieces.map(q => [q.id, q.place, +q.x.toFixed(3), +q.z.toFixed(3)]), teams: J.teams.map(T => ({ id: T.id, done: T.done, aborted: !!T.aborted, piece: T.piece })), returns: J.ledger ? J.ledger.log().filter(e => e.type === 'phase' && e.phase === 'return').length : 0,
    refused: J.refused, errs: c.errs(), line: c.line(), text: c.text(), notes: M.notes(J), cannot: cn0(J, M), robots: J.robots.map(r => r.state + (r.parked ? ':parked' : '')) };
  function cn0(J, M) { return M.counts(J).cannot; }
};

/* ================= 1. flag off ================= */
if (want(1)) {
  const { p, errs, reqs } = await open(BASE);
  await p.waitForTimeout(4000);
  const r = await S(p, () => ({ L: typeof window.LI_CREW, M: typeof window.LI_CREW_MODEL, h: typeof window.__crew, scripts: [...document.scripts].map(s => s.src).filter(s => /crew|team\/team/.test(s)).length, gerr: __gift.err(), hud: !!document.getElementById('crew-hud'), drawn: typeof window.__crewDrawn + typeof window.__crewHeap, key: localStorage.getItem('li.gift.day1.crew'), robots: __li.campstart.rt().sim().robots.map(r => r.state) }));
  ok(r.L === 'undefined' && r.M === 'undefined' && r.h === 'undefined' && r.scripts === 0 && r.drawn === 'undefinedundefined' && r.key === null, 'flag off: no crew script, no crew global, no team script, no crew save');
  ok(!reqs.some(u => /crew|team\/team/.test(u)), 'flag off: nothing is requested for the crew');
  ok(errs.length === 0 && r.gerr.length === 0 && !r.hud, 'flag off: zero console errors, no gift error, no crew line' + (errs[0] ? ' ' + errs[0] : ''));
  ok(r.robots.every(s => s !== 'task'), 'flag off: no camp robot is lent out to a crew (' + r.robots.join(',') + ')');
  await p.close();
  const c = await open('?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&custody=1&glide=0'); const rc = await S(c.p, () => ({ L: typeof window.LI_CREW, cu: !!(window.LI_CUSTODY && window.LI_CUSTODY.page) })); ok(rc.L === 'undefined' && c.errs.length === 0, '&custody=1 without &crew=1: no crew code, zero console errors (custody present: ' + rc.cu + ')'); await c.p.close();
  const o = await open('?ui=0&q=high&seed=1122&crew=1'); const r2 = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, L: typeof window.LI_CREW })); ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.L === 'undefined', 'a look page (not a gift page) with &crew=1: hash ' + r2.hash + ', ' + r2.tris + ' triangles, no crew code'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122'); const r3 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r3.hash === '8d962c0c' && r3.tris === 88790, 'the default look page: hash ' + r3.hash + ', ' + r3.tris + ' triangles'); await o2.p.close();
}

/* ================= 2 + 3. flag on: the job, a reload in the middle, a build, a reload after, a damaged save ================= */
if (want(2) || want(3)) { let P3 = null; try {
  const { p, errs, reqs } = await open(CREW); P3 = p;
  const hasCrew = await S(p, () => typeof window.__crew);
  ok(hasCrew === 'object', 'flag on: the crew layer is loaded');
  ok(reqs.some(u => /crew_model\.js/.test(u)) && reqs.some(u => /team\/team\.js/.test(u)), 'flag on: the model and the team ledger are the files that load');
  const s0 = await S(p, () => { __gift.setHour(10); const base = Object.assign({}, __gift.state().stock); __crew.start(); const c = __crew; const pl = c.plan(); return { started: c.started(), why: c.why(), n: pl && pl.junk.length, ids: pl && new Set(pl.junk.map(j => j.id)).size, kinds: pl && pl.junk.reduce((a, j) => { a[j.kind] = (a[j.kind] || 0) + 1; return a; }, {}), long: pl && pl.junk.filter(j => j.long).length, map: c.map(), roles: c.roles(), base, toast: __gift.toast(), restored: c.restored(), sep: window.LI_CREW_MODEL.C.HARD, cap: LI_PHYS.page.heapCap() }; });
  ok(s0.started && !s0.restored, 'flag on: a new job starts (' + s0.why + ')');
  ok(s0.n >= 12 && s0.ids === s0.n, 'the pieces are tracked objects: ' + s0.n + ' pieces, ' + s0.ids + ' distinct ids, kinds ' + JSON.stringify(s0.kinds) + ', long beams ' + s0.long);
  ok(s0.roles.length >= 3 && s0.roles.filter(m => m.crew === 'hauler').length >= 2 && s0.roles.filter(m => m.crew === 'sorter').length === 1, 'three or more robots with different roles: ' + s0.roles.map(m => 'r' + m.i + ' ' + m.crew).join(', '));
  ok(s0.map.length >= 1 && s0.map.length <= s0.roles.length && /clearing the shore/.test(s0.toast || ''), 'the job starts with the robots that are free now (' + s0.map.length + ' of ' + s0.roles.length + '), and the game says so: "' + String(s0.toast).slice(0, 90) + '"');
  ok(s0.sep === SEP_RULE, 'the model uses the one separation number ' + SEP_RULE + ' m');
  ok(s0.long >= 1, 'the plan lays out at least one long timber on this island (' + s0.long + '), so a team carry is really tested');
  const arg = { base: s0.base, total: s0.n, maxT: 3600 };
  /* ---- first half, to a moment with pieces in hands and on heaps ---- */
  const a = await S(p, runFn, Object.assign({ stopMid: true }, arg));
  ok(a.bad.length === 0, 'first half, EVERY half second: stock rise == pieces counted in == pieces on heaps, heap things == stock, all ' + s0.n + ' pieces accounted for, audit clean (' + a.steps + ' checks, ' + a.t.toFixed(0) + ' s of play)' + (a.bad[0] ? ': ' + a.bad.join(' | ') : ''));
  ok(a.stopped && !a.done, 'stopped in mid-job to reload: ' + JSON.stringify({ shore: a.counts.shore, hand: a.counts.hand, team: a.counts.team, pad: a.counts.intake, heap: a.counts.heap }));
  const saved = await S(p, () => ({ ok: __gift.save(), key: (localStorage.getItem(__crew.SKEY) || '').length, game: (localStorage.getItem('li.gift.day1') || '').length }));
  ok(saved.ok && saved.key > 500 && saved.game > 100, 'the game\'s save and the crew\'s save are written together (' + saved.game + ' and ' + saved.key + ' characters, the crew under its own key)');
  /* ---- RELOAD in mid-job ---- */
  await load(p, RELOAD); await settled(p);
  const b0 = await S(p, () => { __gift.setHour(10); const before = Object.assign({}, __gift.state().stock); __crew.start(); const c = __crew, M = window.LI_CREW_MODEL, J = c.model(); if (!J) return { started: false, why: c.why(), broken: c.broken(), errs: c.errs() }; c.advance(.01); return { started: c.started(), restored: c.restored(), why: c.why(), before, gstock: Object.assign({}, __gift.state().stock), counts: M.counts(J), credited: M.credited(J), places: J.pieces.map(q => [q.id, q.place, +q.x.toFixed(3), +q.z.toFixed(3)]), n: J.pieces.length, errs: c.errs(), view: c.view(), lent: __li.campstart.rt().sim().robots.filter(r => r.state === 'task').length }; });
  ok(b0.started && b0.restored, 'after the reload the saved job is carried on, not laid out again' + (b0.started ? '' : ' (' + b0.why + ' ' + JSON.stringify(b0.errs) + ')'));
  if (b0.started) {
    /* the page plays on by itself for a few seconds between the reload and this look, so a piece may have gone further (never back), and the stock may only have risen by the pieces counted in since */
    const was = {}; a.places.forEach(q => { was[q[0]] = q[1]; });
    ok(b0.n === s0.n && b0.places.every(q => was[q[0]] !== undefined && RANK(q[1]) >= RANK(was[q[0]])) && b0.counts.shore <= a.counts.shore && b0.counts.shore > 0, 'reload in mid-job: the same ' + s0.n + ' pieces by id, none back on the shore, none gone (shore ' + a.counts.shore + ' -> ' + b0.counts.shore + ', heap ' + a.counts.heap + ' -> ' + b0.counts.heap + ')');
    ok(KS.every(k => b0.gstock[k] - b0.credited[k] === a.gstock[k] - a.credited[k] && b0.gstock[k] - s0.base[k] === b0.credited[k]), 'reload in mid-job: nothing is counted twice: stock minus pieces counted in is the same before and after: ' + JSON.stringify(a.gstock) + ' -> ' + JSON.stringify(b0.gstock) + ', counted in ' + JSON.stringify(b0.credited));
    ok(b0.lent >= 1 && b0.errs.length === 0, 'the camp robots are lent out again where they stood (' + b0.lent + ' at work), no crew error' + (b0.errs[0] ? ' ' + b0.errs[0] : ''));
  }
  /* ---- second half, to the end ---- */
  if (!b0.started) throw new Error('no job after the reload: ' + b0.why);
  const run = await S(p, runFn, arg);
  ok(run.bad.length === 0, 'second half, EVERY half second: the same checks (' + run.steps + ' checks, to ' + run.t.toFixed(0) + ' s of play)' + (run.bad[0] ? ': ' + run.bad.join(' | ') : ''));
  ok(run.done, 'the robots clear all ' + s0.n + ' pieces across the reload: ' + run.line + (run.done ? '' : ' | ' + run.robots.join() + ' | ' + run.notes.join(' ')));
  const c = run.counts; ok(c.heap === s0.n && c.shore === 0 && c.hand === 0 && c.team === 0 && c.intake === 0, 'every piece is on a heap, none on the shore, in a hand or on the pad: ' + JSON.stringify({ shore: c.shore, hand: c.hand, intake: c.intake, heap: c.heap }));
  ok(KS.every(k => run.gstock[k] - s0.base[k] === c.byKind[k] && run.stock[k] === c.byKind[k]), 'the game stock rose by exactly the pieces of each kind, across the reload: ' + JSON.stringify(KS.map(k => [k, run.gstock[k] - s0.base[k], c.byKind[k]])));
  const hc = await S(p, () => { const J = __crew.model(), M = LI_CREW_MODEL, h = {}; J.log.filter(e => e.type === 'claim').forEach(e => { h[e.piece + '|' + e.t] = 1; }); return J.pieces.filter(q => !q.credited).length; });
  ok(hc === 0, 'every piece was counted into the stock exactly once (by id): ' + hc + ' uncounted');
  ok(Math.min(a.minSep, run.minSep) >= SEP_RULE - 1e-6, 'the crew robots kept apart: closest ' + Math.min(a.minSep, run.minSep).toFixed(2) + ' m between centres (the rule is ' + SEP_RULE + ' m)');
  ok(Math.max(a.maxV, run.maxV) <= 1.02, 'no camp robot moved faster than its speed (peak ' + Math.max(a.maxV, run.maxV).toFixed(2) + ' x v)');
  ok(a.lent > 0 && run.lent > 0, 'the work ran on the camp robots (sim state task seen ' + (a.lent + run.lent) + ' times)');
  const fin = run.teams.filter(T => T.done && !T.aborted);
  ok(fin.length === s0.long && run.returns === s0.long, 'team carry: ' + fin.length + ' of ' + s0.long + ' long timber(s) carried to the heap by two robots through the team ledger (' + run.returns + ' finished ledger jobs, ' + run.teams.filter(T => T.aborted).length + ' stopped and tried again, ' + run.refused + ' refusals)');
  ok(run.errs.length === 0 && errs.length === 0, 'zero console errors and no crew error' + (errs[0] ? ' ' + errs[0] : '') + (run.errs[0] ? ' ' + run.errs[0] : ''));
  /* the heap picture: one list per heap; physical.js draws the game's units, the crew draws its pieces, each in its own slot */
  const picFn = () => { __gift.phys(); const ph = LI_PHYS.page, M = LI_CREW_MODEL, J = __crew.model(); __crew.advance(.1); ph.tick(.05); ph.tick(.05); const hp = ph.state().counts.heaps, v = __crew.view(), st = __gift.state().stock, cap = ph.heapCap(), o = {};
    ['planks', 'rope', 'glass', 'metal'].forEach(k => { const hv = M.heapView(J, k), at = Object.keys(hv.at).map(id => hv.at[id]), all = hv.x.concat(at).sort((a, b) => a - b); o[k] = { phys: hp[k], crew: k === 'planks' ? v.planks + v.beams : v[k], stock: st[k], cap, slotsOk: all.every((q, i) => q === i), at: hv.at }; });
    return { o, line: __crew.hud(), text: __crew.text(), words: __crew.words(), used: J.pieces.filter(q => q.place === 'used').map(q => q.id) }; };
  const pic = await S(p, picFn);
  ok(KS.every(k => pic.o[k].phys + pic.o[k].crew === Math.min(pic.o[k].stock, pic.o[k].cap) && pic.o[k].slotsOk), 'heap picture: game units drawn by physical.js + crew pieces drawn by the crew == the stock (up to the cap ' + pic.o.planks.cap + '), every slot used once: ' + JSON.stringify(KS.map(k => [k, pic.o[k].phys, pic.o[k].crew, pic.o[k].stock])));
  ok(/Cleared \d+ of \d+/.test(pic.line || ''), 'the progress line reads: ' + pic.line);
  ok(/Hauler/.test(pic.text) && /Sorter/.test(pic.text) && !/\br\d\b|\bj\d\d\b|\|| - /.test(pic.text), 'the words under it are plain (no robot or piece ids): "' + String(pic.text).replace(/\s+/g, ' ').slice(0, 200) + '"');
  /* FINDING 5: a build takes one plank from the stock: the top piece leaves the heap by id; the picture and the stock still agree; no other piece changes slot */
  const spent = await S(p, () => { const st = Object.assign({}, __gift.state().stock); st.planks -= 1; __gift.stockSet(st); return st.planks; });
  const pic2 = await S(p, picFn);
  const gone = Object.keys(pic.o.planks.at).filter(id => pic2.o.planks.at[id] === undefined), kept = Object.keys(pic2.o.planks.at);
  ok(pic2.o.planks.stock === spent && pic2.o.planks.phys + pic2.o.planks.crew === Math.min(spent, pic2.o.planks.cap), 'a build takes a plank: the heap shows one thing fewer, the picture == the stock (' + pic2.o.planks.phys + ' + ' + pic2.o.planks.crew + ' == ' + spent + ')');
  ok(gone.length + (pic.o.planks.phys - pic2.o.planks.phys) === 1 && (gone.length === 0 || pic2.used.indexOf(gone[0]) >= 0) && kept.every(id => pic2.o.planks.at[id] === pic.o.planks.at[id]), 'exactly one thing left the planks heap' + (gone.length ? ' (the crew piece ' + gone[0] + ', now marked used)' : ' (a unit of the game\'s own)') + '; no other crew piece changed its slot');
  /* the end: the card and the build choice */
  const card = await S(p, () => ({ text: __gift.cardText(), cardOpen: !!__gift.card(), toast: __gift.toast() }));
  ok(/shore is clear/i.test(card.text) || /shore is clear/i.test(card.toast || ''), 'the game says the shore is clear: "' + (card.text || card.toast).slice(0, 80).replace(/\s+/g, ' ') + '"');
  const click = await S(p, () => __gift.clickBtn('Choose what to build'));
  const after = await S(p, () => ({ text: __gift.cardText() }));
  ok(click && /build|cottage|cistern|jetty|hide|kiosk/i.test(after.text), 'the button offers the build choice (the game\'s own build card): "' + after.text.slice(0, 80).replace(/\s+/g, ' ') + '"');
  /* ---- RELOAD after the end ---- */
  const end = await S(p, () => { __gift.closeCard && __gift.closeCard(); const okS = __gift.save(); const J = __crew.model(), M = LI_CREW_MODEL; return { okS, gstock: Object.assign({}, __gift.state().stock), counts: M.counts(J), text: localStorage.getItem(__crew.SKEY) }; });
  await load(p, RELOAD); await settled(p);
  const e1 = await S(p, () => { __gift.setHour(10); const before = Object.assign({}, __gift.state().stock); __crew.start(); const c = __crew, M = LI_CREW_MODEL, J = c.model(); if (!J) return { started: false, why: c.why() }; c.advance(20); return { started: c.started(), restored: c.restored(), done: J.done, before, gstock: Object.assign({}, __gift.state().stock), counts: M.counts(J), n: J.pieces.length, view: c.view(), errs: c.errs() }; });
  ok(e1.started && e1.restored && e1.done, 'reload after the end: the finished job is loaded as finished' + (e1.started ? '' : ' (' + e1.why + ')'));
  if (e1.started) {
    ok(KS.every(k => e1.before[k] === end.gstock[k] && e1.gstock[k] === end.gstock[k]), 'reload after the end: the stock is unchanged after 20 s more of play (the bug added up to ' + s0.n + ' per reload): ' + JSON.stringify(end.gstock) + ' -> ' + JSON.stringify(e1.gstock));
    ok(e1.n === s0.n && e1.counts.shore === 0 && e1.counts.heap === end.counts.heap && e1.counts.used === end.counts.used, 'reload after the end: the same ' + s0.n + ' pieces, none back on the shore (' + e1.counts.heap + ' on heaps, ' + e1.counts.used + ' used in a build)');
  }
  /* ---- a DAMAGED save: one heap piece is put back on the shore in the saved text (the shape of the old bug). The crew must refuse it. ---- */
  const dmg = (() => { const o = JSON.parse(end.text), q = o.model.pieces.find(x => /^heap:/.test(x.place)); q.place = 'shore'; return JSON.stringify(o); })();
  await p.addInitScript(t => { try { localStorage.setItem('li.gift.day1.crew', t); } catch (e) { } }, dmg);   /* set as the next page opens */
  await load(p, RELOAD); await settled(p);
  const d1 = await S(p, () => { __gift.setHour(10); const before = Object.assign({}, __gift.state().stock); const r = __crew.start(); __crew.advance(15); return { r, started: __crew.started(), broken: __crew.broken(), why: __crew.why(), model: !!__crew.model(), before, gstock: Object.assign({}, __gift.state().stock), toast: __gift.toast(), hud: !!document.getElementById('crew-hud') }; });
  ok(!d1.started && d1.broken && !d1.model && /could not be read/.test(d1.why || ''), 'a damaged save is refused: the crew does not start and says why: "' + String(d1.why).slice(0, 110) + '"');
  ok(KS.every(k => d1.gstock[k] === d1.before[k] && d1.before[k] === end.gstock[k]), 'a damaged save: the stock is unchanged, nothing is laid out again or counted twice: ' + JSON.stringify(d1.gstock));
  ok(errs.length === 0, 'zero console errors across the three reloads' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
} catch (e) { ok(false, 'the flag-on run broke off: ' + String(e && e.message).slice(0, 300)); if (P3) await P3.close(); } }
/* ================= 4. a short job: night, the stock cap, the end ================= */
if (want(4)) { let P4 = null; try {
  const { p, errs } = await open(CREW + '&menu=1&crewn=8'); P4 = p;
  /* the glass stock is one under the cap: one of the two glass pieces fits */
  const s0 = await S(p, () => { __gift.setHour(10); const st = Object.assign({}, __gift.state().stock); st.glass = 59; __gift.stockSet(st); __crew.start(); return { started: __crew.started(), why: __crew.why(), n: __crew.model() && __crew.model().pieces.length, base: st }; });
  ok(s0.started && s0.n === 8, 'a short job (crewn=8) starts: ' + s0.n + ' pieces (' + s0.why + ')');
  await S(p, () => { __crew.advance(40); });
  /* NIGHT (FINDING 4) */
  await S(p, () => { __gift.setHour(23); }); await p.waitForTimeout(2500);
  const n1 = await S(p, () => { const c = __crew, M = LI_CREW_MODEL, J = c.model(); const sh = c.sheltered(); c.advance(240); const cn = M.counts(J), places = JSON.stringify(J.pieces.map(q => [q.id, q.place, q.x, q.z])), claims = J.log.filter(e => e.type === 'claim').length; c.advance(60);
    return { sh, paused: J.paused, home: J.robots.map(r => r.state + (r.parked ? ':parked' : '')), cn, still: places === JSON.stringify(J.pieces.map(q => [q.id, q.place, q.x, q.z])) && claims === J.log.filter(e => e.type === 'claim').length, notes: M.notes(J), text: c.text(), say: c.say(), errs: c.errs() }; });
  ok(n1.sh === 'night' && n1.paused, 'at 23:00 the page tells the model to shelter (' + n1.sh + ')');
  ok(n1.home.every(s => /^(home|recharge):parked$/.test(s)) && n1.cn.hand === 0 && n1.cn.team === 0, 'at night every robot finishes what it holds and goes home: ' + n1.home.join(', ') + '; nothing left in a hand');
  ok(n1.still, 'at night nothing moves and no piece is taken (60 s watched)');
  ok(n1.notes.some(t => /sheltering from the night/.test(t)) && /sheltering/.test(n1.text) && /sheltering/.test(n1.say.text) && !n1.say.panel, 'the player is told in one plain line (the panel is a developer tool, hidden without &dev=1): "' + n1.say.text + '"');
  await S(p, () => { __gift.setHour(10); }); await p.waitForTimeout(2500);
  /* the CAP (FINDING 6) */
  /* (while the robots sheltered the camp had them back, and the game may have brought glass of its own: so one glass piece fits, or none) */
  const r = await S(p, () => { const c = __crew, M = LI_CREW_MODEL, J = c.model(); let k = 0, over = 0; const rest = () => J.pieces.filter(q => q.kind !== 'glass' && !/^heap/.test(q.place)).length;
    while (k++ < 1500 && !(rest() === 0 && __gift.state().stock.glass === 60 && M.counts(J).hand === 0 && M.counts(J).intake === 0)) { c.advance(1); if (__gift.state().stock.glass > 60) over++; } c.advance(60); const cn = M.counts(J), gl = J.pieces.filter(q => q.kind === 'glass');
    return { sh: c.sheltered(), done: J.done, cn, over, rest: rest(), glass: __gift.state().stock.glass, gl: gl.map(q => q.place.split(':')[0] + (q.res ? '(claimed)' : '') + (q.credited ? '+' : '')), notes: M.notes(J), text: c.text(), say: c.say(), robots: J.robots.map(r => r.state), errs: c.errs() }; });
  const waitN = r.gl.filter(g => g === 'shore').length;
  ok(r.sh === '' && r.rest === 0, 'in the morning the crew works again: the six pieces that are not glass are on their heaps (' + r.cn.heap + ' of 8 on heaps; ' + r.robots.join() + ')');
  ok(r.glass === 60 && r.over === 0 && waitN >= 1 && r.gl.every(g => g === 'shore' || g === 'heap+' || g === 'heap') && !r.done && r.cn.waiting === waitN, 'the stock cap: the glass stock is 60 and never over; ' + waitN + ' glass piece(s) wait on the shore, untouched; nothing is lost: glass pieces ' + r.gl.join(' and '));
  ok(r.notes.some(t => /glass heap is full \(60\)/.test(t)) && /glass heap is full/.test(r.text) && /glass pile is full/.test(r.say.text) && !r.say.panel, 'the player is told in one plain line: "' + r.say.text + '" (developer panel: "' + r.notes.join(' ') + '")');
  /* a build uses ten glass: the crew piece on top leaves by id, and the waiting piece is fetched */
  const r2 = await S(p, () => { const c = __crew, M = LI_CREW_MODEL, J = c.model(); const st = Object.assign({}, __gift.state().stock); st.glass = 50; __gift.stockSet(st); let k = 0; while (!J.done && k++ < 1500) c.advance(1); const cn = M.counts(J); return { done: J.done, cn, glass: __gift.state().stock.glass, line: c.line(), errs: c.errs() }; });
  ok(r2.done && r2.cn.heap + r2.cn.used === 8 && r2.cn.used === r.gl.filter(g => g === 'heap+').length && r2.glass === 50 + 2 - r2.cn.used && r2.line === 'Cleared 8 of 8', 'after ten glass are used there is room: a crew glass piece on top of the heap left by id (' + r2.cn.used + ' used), the ' + waitN + ' waiting were fetched and counted: glass ' + r2.glass + ', ' + r2.line);
  const click = await S(p, () => __gift.clickBtn('Choose what to build'));
  await p.waitForTimeout(800);
  const menu = await S(p, () => ({ open: !!(window.LI_MENU && window.LI_MENU.state && window.LI_MENU.state().open), txt: (document.body.innerText || '').slice(0, 4000) }));
  ok(click, 'with &menu=1 the clear card offers the build choice');
  ok(menu.open || /NOW|Build|Now/.test(menu.txt), 'with &menu=1 the menu (menu.js) opens: ' + (menu.open ? 'LI_MENU open' : 'text has the menu'));
  ok(errs.length === 0 && r.errs.length === 0 && r2.errs.length === 0 && n1.errs.length === 0, 'the short job: zero console errors and no crew error' + (errs[0] ? ' ' + errs[0] : '') + (r.errs[0] || r2.errs[0] || n1.errs[0] || ''));
  await p.close();
} catch (e) { ok(false, 'the short job broke off: ' + String(e && e.message).slice(0, 300)); if (P4) await P4.close(); } }
/* ================= 5. level 1: the crew works within 10 s, with no tap ================= */
if (want(5)) { let P5 = null; try {
  const LV = '?game=gift&q=high&device=desktop&giftsave=1&glide=0&weather=fair&level=1&crew=1';
  const CLOCK = () => { window.__sim = 0; let last = 0; const f = t => { if (last) window.__sim += Math.min(Math.max((t - last) / 1000, 0), .25); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); };   /* game time: what the game's own tick counts (frame time, at most .25 s a frame), not wall time on a slow software renderer */
  const goes = (p, limit) => p.evaluate(async (limit) => {
    const t0 = window.__sim;
    for (;;) {
      const c = window.__crew, J = c && c.model();
      if (J) { const r = J.robots.find(q => q.moving || q.piece); if (r) return { t: window.__sim - t0, robot: r.id, state: r.state, why: r.why, started: true }; }
      if (window.__sim - t0 > limit) return { t: null, started: !!(c && c.started()), why: c && c.why(), robots: J ? J.robots.map(q => q.id + ' ' + q.role + ' ' + q.state + (q.parked ? ':parked' : '')) : null };
      await new Promise(r => setTimeout(r, 100));
    }
  }, limit);
  const { p, errs } = await open(LV, CLOCK); P5 = p;
  const g1 = await goes(p, 60);
  ok(g1.t !== null && g1.t <= 10, 'level 1, fresh load, no tap: the first crew robot leaves for a piece ' + (g1.t === null ? 'never within 60 s (' + JSON.stringify(g1) + ')' : g1.t.toFixed(1) + ' s after the scene is ready') + ' (limit 10 s)');
  const w1 = await S(p, () => { const J = __crew.model(); return { n: J.robots.length, free: J.robots.map(q => q.id) }; });
  ok(w1.n >= 2, 'level 1: the crew has at least two robots at work from the start (' + w1.free.join() + ')');
  /* wait for the crew's save (written with the game's own), then reload as a player does */
  await p.waitForFunction(() => { try { return !!localStorage.getItem('li.gift.day1.crew'); } catch (e) { return false; } }, null, { timeout: 120000, polling: 500 }).catch(() => { });
  const saved = await S(p, () => { try { return !!localStorage.getItem('li.gift.day1.crew'); } catch (e) { return false; } });
  ok(saved, 'level 1: the crew job is saved with the game');
  await load(p, LV);
  const g2 = await goes(p, 60);
  const r2 = await S(p, () => ({ restored: __crew.restored(), broken: __crew.broken() }));
  ok(r2.restored && !r2.broken, 'level 1, reload: the saved job is carried on (not laid out again)');
  ok(g2.t !== null && g2.t <= 10, 'level 1, reload from the save, no tap: a crew robot is on its way ' + (g2.t === null ? 'never within 60 s (' + JSON.stringify(g2) + ')' : g2.t.toFixed(1) + ' s after the scene is ready') + ' (limit 10 s)');
  ok(errs.length === 0, 'level 1: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
} catch (e) { ok(false, 'the level 1 start broke off: ' + String(e && e.message).slice(0, 300)); if (P5) await P5.close(); } }
/* ================= 6. level 1: the dead robot is never lent; an explicit order is the player's even when equal to the seed ================= */
if (want(6)) { let P6 = null; try {
  const LV = '?game=gift&q=high&device=desktop&giftsave=1&glide=0&weather=fair&level=1&crew=1';
  const { p, errs } = await open(LV); P6 = p;
  await settled(p);
  const fi = await S(p, () => __gift.state().fault.findIndex(Boolean));
  ok(fi >= 0, 'level 1: the stalled carrier is robot ' + fi);
  /* a slow player: 200 s of game time pass before the first tap */
  const slow = await S(p, () => { let moved = 0, lent = 0; const sim = __li.campstart.rt().sim(), b = sim.robots[__gift.state().fault.findIndex(Boolean)], x0 = b.x, z0 = b.z; for (let k = 0; k < 400; k++) { __crew.advance(.5); if (b.state === 'task') lent++; if (Math.hypot(b.x - x0, b.z - z0) > .01) moved++; } const J = __crew.model(); const m = J && J.robots.find(q => q.id === 'r' + __gift.state().fault.findIndex(Boolean)); return { lent, moved, off: b.off, fault: b.fault, state: b.state, dead: m ? !!m.dead : null, crewMoved: m ? !!(m.moving || m.piece) : null }; });
  ok(slow.lent === 0 && slow.moved === 0 && slow.off === true && slow.fault === 'battery' && slow.state === 'bay', 'level 1, 200 s of game time with no tap: the stalled robot is never lent and never moves: ' + JSON.stringify(slow));
  ok(!slow.crewMoved, 'level 1: the crew does not walk the dead robot (' + JSON.stringify(slow) + ')');
  /* now the battery goal, as a player does it, and it finishes */
  await S(p, () => { try { __gift.closeCard(); } catch (e) { } __gift.act('spares'); });
  await p.waitForTimeout(600);
  ok(await S(p, () => __gift.clickBtn('Open it')), 'level 1: the spares crate is opened');
  await p.waitForTimeout(600); await S(p, () => { __gift.closeCard(); });
  await S(p, i => __gift.robotCardOpen(i), fi); await p.waitForTimeout(500);
  ok(await S(p, () => __gift.clickBtn('Fit a battery')), 'level 1: "Fit a battery" is pressed');
  await p.waitForTimeout(500);
  ok((await S(p, () => __gift.fitState())) !== null, 'level 1: the fit is under way after 200 s');
  const hh = await S(p, () => __gift.handHold('fitpost', 10));
  await p.waitForFunction(i => __gift.state().fault[i] === null && __gift.state().robots[i] === true, fi, { timeout: 300000, polling: 300 }).catch(() => { });
  const fx = await S(p, i => ({ fault: __gift.state().fault[i], on: __gift.state().robots[i], off: __li.campstart.rt().sim().robots[i].off, hh: __gift.state().jobs }), fi);
  ok(fx.fault === null && fx.on === true && fx.off === false, 'level 1: the slow player finishes the battery goal (' + JSON.stringify(fx) + ', hold ' + JSON.stringify(hh) + ')');
  /* an explicit order equal to the seed */
  const o1 = await S(p, () => { __gift.giveOrder(0, 'rope'); __gift.giveOrder(0, 'planks'); const m = () => __crew.model() && __crew.model().robots.find(q => q.id === 'r0'); const out = { jobs: __gift.state().jobs.slice(0, 2) }; for (let k = 0; k < 120; k++) __crew.advance(.5); const r = m(); out.leave = r ? r.leave : null; out.state = r ? r.state : null; out.piece = r ? r.piece : null; out.campState = __li.campstart.rt().sim().robots[0].state; return out; });
  ok(o1.jobs[0] === 'planks' && o1.leave === true && o1.piece === null && o1.state !== 'to_pick' && o1.state !== 'pick' && o1.state !== 'to_drop', 'level 1: an explicit order equal to the seed is the player\'s: the crew lets robot 0 go (' + JSON.stringify(o1) + ')');
  ok(errs.length === 0, 'level 1: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
} catch (e) { ok(false, 'the level 1 dead-robot run broke off: ' + String(e && e.message).slice(0, 300)); if (P6) await P6.close(); } }
await browser.close();
console.log((fails ? 'FAIL ' : 'PASS ') + (n - fails) + ' of ' + n);
process.exit(fails ? 1 : 0);
