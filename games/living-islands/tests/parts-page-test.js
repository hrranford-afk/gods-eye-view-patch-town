/* THE PARTS LIST, page test: headless chromium on software GL (swiftshader), not a device. Slow: allow 15 minutes. ONE page test at a time.
   Run: NODE_PATH=/opt/node22/lib/node_modules node tests/parts-page-test.js [shots=DIR]
   At 700x1000 (an iPad held upright), the lowest tier (&q=low), ?game=gift&level=1:
     the handle exists and the panel is closed; one tap opens it; both tabs list rows; the totals equal the crew's own piece count; the Washed-up groups open and show a one-word state per piece;
     a found row moves the camera so the piece is on screen and rings it; a not-found row shows a one-line clue and does not put the piece at the middle of the picture;
     the panel never overlaps the hint line or the day box (bounding boxes), at 700x1000 and at 1180x820; rows are at least 44 px; &parts=0 removes it; &partsside=left flips it;
     the player's own touch on the island ends a parts look; zero console errors. Pictures (when shots=DIR is given) are written to DIR. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const SHOTS = arg('shots', ''); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function open(qs, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await ctx.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(900000);
  p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { });
  await p.waitForFunction(() => !window.__crew || __crew.started() || __crew.broken(), null, { timeout: 300000, polling: 500 }).catch(() => { });
  return { ctx, p, errs };
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const box = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const cs = getComputedStyle(e); if (cs.display === 'none') return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const hit = (a, b) => !!(a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5);
const camOf = p => p.evaluate(() => { const c = __li.xboat.camera(), v = c.position; return { x: v.x, y: v.y, z: v.z }; }).catch(() => null);
/* where a world point is on the screen, as the page itself projects it (viewport pixels), and whether the HUD or the panel is over it */
const scr = (p, x, z) => p.evaluate(([x, z]) => { const cam = __li.xboat.camera(); cam.updateMatrixWorld(); const H = LI_GIFT.partsHook, s = H.screenOf(x, H.groundY(x, z) + .3, z); const W = innerWidth, Hh = innerHeight; return s ? { x: s.x, y: s.y, dx: s.x - W / 2, dy: s.y - Hh / 2, inside: s.x > 0 && s.x < W && s.y > 0 && s.y < Hh } : null; }, [x, z]);

/* ---------------------------------------------------------------- 700 x 1000, lowest tier ---------------------------------------------------------------- */
const URL1 = '?game=gift&level=1&q=low', ONLY = arg('only', ''), want = k => !ONLY || ONLY.split(',').includes(k);
if (want('main')) {
const { p, errs, ctx } = await open(URL1, 700, 1000);
await p.waitForFunction(() => window.__parts && __parts.snapshot() && document.getElementById('pl'), null, { timeout: 300000 });
await p.waitForTimeout(1500);
const H0 = await box(p, '#pl-handle'), PL0 = await box(p, '#pl');
ok(!!H0 && H0.w >= 40 && H0.h >= 44 && H0.r > 650, 'the handle exists on the right edge of the screen (' + JSON.stringify(H0) + ')');
ok(await p.evaluate(() => !__parts.isOpen() && !document.getElementById('pl').classList.contains('pl-open')), 'the panel is closed by default');
ok(PL0 && PL0.l >= 695, 'the closed panel is off screen (its left edge is at ' + (PL0 && Math.round(PL0.l)) + ')');
await shot(p, '1_closed');
const clue0 = await p.evaluate(() => __gift.hintNow());
/* the crew's own piece count */
const crewN = await p.evaluate(() => __crew.model().pieces.length);
ok(crewN >= 8, 'the crew has its pieces (' + crewN + ')');
/* one tap opens */
await p.tap('#pl-handle'); await p.waitForTimeout(700);
ok(await p.evaluate(() => __parts.isOpen()), 'one tap on the handle opens the panel');
const PL1 = await box(p, '#pl');
ok(PL1 && PL1.r <= 701 && PL1.l < 480 && PL1.l > 300, 'the open panel is on screen at the right (' + JSON.stringify(PL1 && { l: Math.round(PL1.l), r: Math.round(PL1.r), t: Math.round(PL1.t), b: Math.round(PL1.b) }) + ')');
const keyRows = await p.evaluate(() => [...document.querySelectorAll('#pl-body .pl-row')].map(e => ({ t: e.textContent, h: e.getBoundingClientRect().height })));
ok(keyRows.length >= 1, 'the Key parts tab lists rows (' + keyRows.length + ': ' + keyRows.map(r => r.t.slice(0, 40)).join(' | ') + ')');
ok(keyRows.every(r => r.h >= 44), 'every row is at least 44 px high (smallest ' + Math.round(Math.min(...keyRows.map(r => r.h))) + ')');
ok(keyRows.some(r => /Spares crate/.test(r.t) && /unopened/.test(r.t)), 'the Key tab names the spares crate, unopened');
ok(keyRows.some(r => /battery/i.test(r.t) && /not fitted/.test(r.t)), 'the Key tab names the stalled robot\'s battery, not fitted');
await shot(p, '2_key_open');
/* a second tap closes, a third opens */
await p.tap('#pl-handle'); await p.waitForTimeout(600); ok(await p.evaluate(() => !__parts.isOpen()), 'a second tap closes it'); await p.tap('#pl-handle'); await p.waitForTimeout(600);
/* the washed up tab */
await p.tap('#pl-tabs [data-tab=washed]'); await p.waitForTimeout(500);
const groups = await p.evaluate(() => [...document.querySelectorAll('#pl-body .pl-row')].map(e => e.querySelector('b').textContent));
ok(groups.length === 4 && groups.every(g => /\d+ of \d+ found/.test(g)), 'the Washed up tab lists four groups with counts: ' + groups.join(' | '));
const sum = groups.reduce((a, g) => a + +/of (\d+)/.exec(g)[1], 0);
ok(sum === crewN, 'the group totals add up to the crew\'s own piece count (' + sum + ' of ' + crewN + ')');
const tot = await p.evaluate(() => __crew.model().pieces.length), bt = await p.evaluate(() => __parts.built().washed.total);
ok(bt === tot, 'the list total equals the crew model\'s piece count (' + bt + ' = ' + tot + ')');
ok(await p.evaluate(() => { const ids = __crew.model().pieces.map(p => p.id).sort().join(), got = __parts.built().washed.groups.flatMap(g => g.rows.map(r => r.id)).sort().join(); return ids === got; }), 'every crew piece appears once, nothing else');
/* open the planks group */
await p.tap('#pl-body .pl-row'); await p.waitForTimeout(500);
const sub = await p.evaluate(() => [...document.querySelectorAll('#pl-body .pl-sub')].map(e => ({ n: e.querySelector('b').textContent, st: e.querySelector('.pl-st').textContent, h: e.getBoundingClientRect().height })));
ok(sub.length >= 3 && sub.every(r => r.st.split(' ').length <= 3 && r.h >= 44), 'a group opens to show each piece with a short state (' + sub.slice(0, 4).map(r => r.n + ': ' + r.st).join(', ') + ')');
await shot(p, '3_washed_group');
/* pieces: one found one, one not-found one. Wait for the crew to have touched a piece (a robot has reached it = found) */
await p.waitForFunction(() => __parts.built().washed.found >= 1 || __parts.built().washed.groups.some(g => g.rows.some(r => r.found)), null, { timeout: 600000, polling: 1000 }).catch(() => { });
const pick = await p.evaluate(() => { const rows = __parts.built().washed.groups.flatMap(g => g.rows); return { found: rows.filter(r => r.found).map(r => r.id), nf: rows.filter(r => !r.found).map(r => r.id), n: rows.length }; });
ok(pick.found.length > 0 && pick.nf.length > 0, 'by now some pieces are found and some are not (found ' + pick.found.length + ', not found ' + pick.nf.length + ')');
/* tap a NOT FOUND row */
let nfId = null, nfPos = null, camBefore = null, clueTxt = '';
for (let att = 0; att < 4 && !/side of the island|middle of the island/.test(clueTxt); att++) {   /* a piece may be found between the choice and the tap (the crew, or the camera): choose again */
  nfId = await p.evaluate(() => { const r = __parts.built().washed.groups.flatMap(g => g.rows).filter(r => !r.found); return r.length ? r[r.length - 1].id : null; }); if (!nfId) break;
  await p.evaluate(id => { const gs = __parts.built().washed.groups, k = gs.find(g => g.rows.some(r => r.id === id)).kind; gs.forEach(g => { const open = !!document.querySelector('#pl-body [data-r="g:' + g.kind + '"][aria-expanded=true]'); if (g.kind === k ? !open : open) __parts.group(g.kind); }); }, nfId);
  await p.waitForTimeout(400);
  nfPos = await p.evaluate(id => { const q = __crew.model().pieces.find(p => p.id === id); return { x: q.x, z: q.z }; }, nfId);
  camBefore = await p.evaluate(() => { const c = LI_GIFT.partsHook.cam(); return { tx: c.tx, tz: c.tz, dist: c.dist }; });
  if (!(await p.evaluate(id => { const e = document.querySelector('#pl-body [data-r="p:' + id + '"]'); return !!e && e.classList.contains('pl-nf'); }, nfId))) continue;
  await p.tap('#pl-body [data-r="p:' + nfId + '"]'); await p.waitForTimeout(500);
  clueTxt = await p.evaluate(() => document.getElementById('pl-clue').textContent);
}
ok(/side of the island|middle of the island/.test(clueTxt) && !/[0-9]/.test(clueTxt) && !clueTxt.includes('\n'), 'a not-found row shows a one-line clue with no numbers: "' + clueTxt + '"');
await p.waitForFunction(() => { const f = LI_GIFT.partsHook.cam(); return true; });
await p.waitForTimeout(4500);
const camAfter = await p.evaluate(() => { const c = LI_GIFT.partsHook.cam(); return { tx: c.tx, tz: c.tz, dist: c.dist, theta: c.theta }; });
const moved = Math.hypot(camAfter.tx - camBefore.tx, camAfter.tz - camBefore.tz);
const sNF = await scr(p, nfPos.x, nfPos.z);
ok(moved > 3, 'the camera turned toward the area (the look-at point moved ' + moved.toFixed(1) + ' m)');
ok(!sNF || !sNF.inside || Math.hypot(sNF.dx, sNF.dy) > 140, 'the not-found piece is NOT at the middle of the picture' + (sNF ? ' (it is ' + Math.round(Math.hypot(sNF.dx, sNF.dy)) + ' px from the centre' + (sNF.inside ? ', on screen' : ', off screen') + ')' : ' (behind the camera)'));
ok(await p.evaluate(() => !__parts.ring().on), 'and no ring is drawn on it');
await shot(p, '5_not_found_clue');
const nfOnScreen = !!(sNF && sNF.inside);
console.log('   (note: the not-found piece is ' + (nfOnScreen ? 'still somewhere on the screen' : 'off the screen') + ' after the clue turn)');
/* tap a FOUND row */
const fId = pick.found[0], fKind = await p.evaluate(id => __parts.built().washed.groups.find(g => g.rows.some(r => r.id === id)).kind, fId);
await p.evaluate(k => { __parts.built().washed.groups.map(g => g.kind).forEach(x => { const open = !!document.querySelector('#pl-body [data-r="g:' + x + '"][aria-expanded=true]'); if (x === k ? !open : open) __parts.group(x); }); }, fKind);
await p.waitForTimeout(500);
await p.tap('#pl-body [data-r="p:' + fId + '"]'); await p.waitForTimeout(1500);
const ring = await p.evaluate(() => __parts.ring());
await shot(p, '4a_found_ring');
await p.waitForTimeout(3500);
const fPos = await p.evaluate(id => { const q = __crew.model().pieces.find(p => p.id === id); return { x: q.x, z: q.z, place: q.place }; }, fId);
const sF = await scr(p, fPos.x, fPos.z), PLb = await box(p, '#pl');
ok(sF && sF.inside, 'tapping a found row moves the camera so that piece is on screen (' + (sF ? Math.round(sF.x) + ',' + Math.round(sF.y) : 'behind the camera') + ')');
ok(sF && Math.hypot(sF.dx, sF.dy) < 330, 'and near the middle of the picture (' + (sF ? Math.round(Math.hypot(sF.dx, sF.dy)) : '?') + ' px from the centre)');
ok(sF && !(PLb && sF.x >= PLb.l && sF.x <= PLb.r && sF.y >= PLb.t && sF.y <= PLb.b), 'and not behind the open panel');
ok(ring.on && ring.id === fId, 'the piece is ringed (' + JSON.stringify(ring) + ')');
await shot(p, '4_found_tapped');
await p.waitForTimeout(6500); ok(await p.evaluate(() => !__parts.ring().on), 'the ring goes out after a few seconds');
/* the player's own touch wins: a drag on the island afterwards moves the camera and nothing pulls it back */
await p.tap('#pl-body [data-r="p:' + fId + '"]'); await p.waitForTimeout(3500);
const c1 = await p.evaluate(() => { const c = LI_GIFT.partsHook.cam(); return { tx: c.tx, tz: c.tz, th: c.theta }; });
await p.mouse.move(200, 500); await p.mouse.down(); await p.mouse.move(120, 520, { steps: 6 }); await p.mouse.move(60, 540, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(1500);
const c2 = await p.evaluate(() => { const c = LI_GIFT.partsHook.cam(); return { tx: c.tx, tz: c.tz, th: c.theta }; });
await p.waitForTimeout(3000);
const c3 = await p.evaluate(() => { const c = LI_GIFT.partsHook.cam(); return { tx: c.tx, tz: c.tz }; });
ok(Math.hypot(c2.tx - c1.tx, c2.tz - c1.tz) > .5 || Math.abs(c2.th - c1.th) > .02, 'the player\'s drag moves the camera after a parts look (' + Math.hypot(c2.tx - c1.tx, c2.tz - c1.tz).toFixed(1) + ' m, turn ' + (c2.th - c1.th).toFixed(2) + ' rad)');
ok(Math.hypot(c3.tx - c2.tx, c3.tz - c2.tz) < 1.5, 'and nothing pulls it back afterwards');
/* found by looking: a piece that has been on the screen for a while is found */
const seenN = await p.evaluate(() => __parts.built().washed.found);
ok(seenN >= 1, 'the found count is saved in the game state (' + (await p.evaluate(() => (__gift.state().found || []).length)) + ' ids in the save)');
const saved = await p.evaluate(() => { __gift.save(); const t = localStorage.getItem('li.gift.day1'); return t ? (JSON.parse(t).found || []).length : -1; }).catch(() => -1);
console.log('   (saved found ids in localStorage: ' + saved + ')');
/* the panel against the HUD at 700x1000 */
await p.evaluate(() => __parts.open()); await p.waitForTimeout(800);
const panel = await box(p, '#pl'), hint = await box(p, '#gd-hint'), day = await box(p, '#gd-strip'), rt = await box(p, '#gd-right');
ok(panel && !hit(panel, hint) && !hit(panel, day), 'at 700x1000 the open panel covers neither the hint line nor the day box (panel ' + JSON.stringify(panel && { l: Math.round(panel.l), t: Math.round(panel.t), b: Math.round(panel.b) }) + ', hint ' + JSON.stringify(hint && { l: Math.round(hint.l), t: Math.round(hint.t) }) + ', day ' + JSON.stringify(day && { r: Math.round(day.r), b: Math.round(day.b) }) + ')');
ok(panel && !hit(panel, rt), 'nor the top-right buttons');
ok(hint && hint.w > 100, 'the hint line is on screen ("' + clue0 + '")');
/* rebuild rate: the rows are rebuilt at most a few times a second, and only while open */
const r0 = await p.evaluate(() => __parts.rebuilds()); await p.waitForTimeout(3000); const r1 = await p.evaluate(() => __parts.rebuilds());
ok(r1 - r0 <= 8, 'rows are rebuilt at most a few times a second (' + (r1 - r0) + ' in 3 s)');
await p.evaluate(() => __parts.close()); await p.waitForTimeout(400); const r2 = await p.evaluate(() => __parts.rebuilds()); await p.waitForTimeout(2500); ok((await p.evaluate(() => __parts.rebuilds())) === r2, 'nothing is rebuilt while the panel is closed');
const sn = await p.evaluate(() => { const s = __parts.snapshot(); return { orders: s.game.orders.length, nextBuild: s.nextBuild }; });
ok(errs.length === 0 && (await p.evaluate(() => __gift.err())).length === 0 && (await p.evaluate(() => __parts.errs())).length === 0, 'zero console errors, no gift error, no parts error' + (errs[0] ? ' ' + errs[0] : ''));
const perr = await p.evaluate(() => __parts.errs()); if (perr.length) console.log('   parts errs: ' + perr.join(' | '));
await ctx.close();
}

/* ---------------------------------------------------------------- 1180 x 820 ---------------------------------------------------------------- */
if (want('1180')) { const { p: q, errs: e2, ctx: c2 } = await open(URL1, 1180, 820);
  await q.waitForFunction(() => window.__parts && __parts.snapshot() && document.getElementById('pl'), null, { timeout: 300000 }); await q.waitForTimeout(1500);
  await q.tap('#pl-handle'); await q.waitForFunction(() => document.getElementById('pl').getBoundingClientRect().left < innerWidth - 250, null, { timeout: 30000 }).catch(() => { }); await q.waitForTimeout(300);
  const panel2 = await box(q, '#pl'), hint2 = await box(q, '#gd-hint'), day2 = await box(q, '#gd-strip'), rt2 = await box(q, '#gd-right');
  ok(panel2 && !hit(panel2, hint2) && !hit(panel2, day2) && !hit(panel2, rt2), 'at 1180x820 the open panel covers neither the hint line, the day box nor the top-right buttons (panel ' + JSON.stringify(panel2 && { l: Math.round(panel2.l), t: Math.round(panel2.t), r: Math.round(panel2.r), b: Math.round(panel2.b) }) + ')');
  ok(await q.evaluate(() => [...document.querySelectorAll('#pl-body .pl-row')].length >= 1), 'the Key tab lists rows at 1180x820');
  await shot(q, '6_key_1180');
  ok(e2.length === 0 && (await q.evaluate(() => __parts.errs())).length === 0, 'zero console errors at 1180x820' + (e2[0] ? ' ' + e2[0] : ''));
  await c2.close(); }

/* ---------------------------------------------------------------- switches ---------------------------------------------------------------- */
if (want('off')) { const { p: q, errs: e3, ctx: c3 } = await open(URL1 + '&parts=0', 700, 1000); await q.waitForTimeout(2500);
  const r = await q.evaluate(() => ({ el: !!document.getElementById('pl'), api: typeof window.__parts, scripts: [...document.scripts].map(s => s.getAttribute('src') || '').filter(s => /parts/.test(s)), hook: !!(window.LI_GIFT && LI_GIFT.partsHook) }));
  ok(!r.el && r.api === 'undefined' && r.scripts.length === 0 && !r.hook, '&parts=0 removes it: no panel, no script fetched, no hook (' + JSON.stringify(r) + ')');
  ok(e3.length === 0, 'zero console errors with &parts=0'); await c3.close(); }
if (want('left')) { const { p: q, errs: e4, ctx: c4 } = await open(URL1 + '&partsside=left', 700, 1000);
  await q.waitForFunction(() => window.__parts && document.getElementById('pl'), null, { timeout: 300000 }); await q.waitForTimeout(1500);
  const hb = await box(q, '#pl-handle'); await q.tap('#pl-handle'); await q.waitForFunction(() => document.getElementById('pl').getBoundingClientRect().right > 250, null, { timeout: 30000 }).catch(() => { }); await q.waitForTimeout(300);
  const pl = await box(q, '#pl'), hint = await box(q, '#gd-hint'), day = await box(q, '#gd-strip');
  ok(hb && hb.l < 20 && pl && pl.l <= 1 && pl.r < 400, '&partsside=left puts the handle and the panel on the left (' + JSON.stringify(pl && { l: Math.round(pl.l), r: Math.round(pl.r) }) + ')');
  ok(pl && !hit(pl, hint) && !hit(pl, day), 'and on the left it still covers neither the hint line nor the day box (panel top ' + (pl && Math.round(pl.t)) + ', day box bottom ' + (day && Math.round(day.b)) + ')');
  await shot(q, '7_left_open'); ok(e4.length === 0, 'zero console errors with &partsside=left'); await c4.close(); }
/* the found list is part of the game's save: with saving on, found ids are written and come back with load() */
if (want('save')) { const { p: q, errs: e6, ctx: c6 } = await open(URL1 + '&giftsave=1', 700, 1000);
  await q.waitForFunction(() => window.__parts && __parts.built() && __parts.built().washed.found >= 1, null, { timeout: 600000, polling: 1000 }).catch(() => { });
  const r = await q.evaluate(() => { const n = __parts.built().washed.found; __gift.save(); const t = JSON.parse(localStorage.getItem('li.gift.day1') || '{}'), l = __gift.load(); return { n, saved: (t.found || []).length, loaded: l && (l.found || []).length }; });
  ok(r.n >= 1 && r.saved >= r.n && r.loaded === r.saved, 'found is saved with the game and loads back (' + JSON.stringify(r) + ')'); ok(e6.length === 0, 'zero console errors with saving on'); await c6.close(); }
/* not the gift game, not level 1: nothing at all */
if (want('nolevel')) { const { p: q, errs: e5, ctx: c5 } = await open('?game=gift&q=low', 700, 1000); await q.waitForTimeout(2000);
  const r = await q.evaluate(() => ({ el: !!document.getElementById('pl'), api: typeof window.__parts, scripts: [...document.scripts].map(s => s.getAttribute('src') || '').filter(s => /parts/.test(s)) }));
  ok(!r.el && r.api === 'undefined' && r.scripts.length === 0, 'without level=1 (?game=gift only) the list does not exist and no file is fetched (' + JSON.stringify(r) + ')'); ok(e5.length === 0, 'zero console errors without level=1'); await c5.close(); }
console.log((fails ? 'FAILED ' : 'OK ') + (n - fails) + ' of ' + n);
await browser.close(); process.exit(fails ? 1 : 0);
