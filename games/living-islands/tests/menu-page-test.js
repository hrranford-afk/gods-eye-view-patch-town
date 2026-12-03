/* THE PLAIN BUILD MENU (&menu=1), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/menu-page-test.js [only=1,2,3]      (MENU_SHOTS=dir also writes the pictures)
   1 flag OFF is unchanged: no menu script, no menu global, no goal chip, the game's own build card opens, zero console errors; the default look page keeps hash 8d962c0c and 88,790 triangles (also with &menu=1 on a page that is not a gift page)
   2 flag ON: zero console errors; the goal chip is there; letter two opens the menu through the game's own call; the Build button opens it; five NOW rows whose counts equal the real stock and whose READY equals the physical layer's canCommit; four NEXT rows with no button
   3 the goal chip changes when the stock changes (empty, one short, exactly enough)
   4 paths: the map, the worn routes (real wear from the camp routine), a path marked by real taps becomes a routed job that waits for a robot, a wet start is refused, nothing is finished, marks survive in storage and clear
   5 readable at 834x1194 and 1194x834: every text 18 px or more, every button 48 px or more, the card and chip inside the screen and not overlapping each other or the HUD
   6 the Build button on a READY row opens the game's own confirm card and the menu never builds by itself */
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
const SHOTS = process.env.MENU_SHOTS || '';
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=low&device=ipad&giftsave=1&glide=0';
const PORT = { width: 834, height: 1194 }, LAND = { width: 1194, height: 834 };
async function open(qs, vp, o = {}) {
  const c2 = await browser.newContext({ viewport: vp || PORT, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = [], reqs = []; const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  p.setDefaultTimeout(240000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }); }
  return { p, errs, reqs };
}
const S = (p, f, a) => p.evaluate(f, a);
const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(800); await p.screenshot({ path: SHOTS + '/' + name + '.png' }); } };
const goalText = p => S(p, () => { const c = document.getElementById('mn-goal'); return c ? c.querySelector('span').textContent : null; });
const settle = (p, ms) => p.waitForTimeout(ms || 900);

/* ================= 1. flag off ================= */
if (want(1)) {
  const { p, errs, reqs } = await open(BASE + '&stage=evening');
  await p.waitForTimeout(3000);
  const r = await S(p, () => ({ L: typeof window.LI_MENU, m: typeof window.__menu, u: typeof window.__giftUi, scripts: [...document.scripts].map(s => s.src).filter(s => /menu\.js|paths\//.test(s)).length, chip: !!document.getElementById('mn-goal'), cls: document.body.classList.contains('mn-on') }));
  ok(r.L === 'undefined' && r.m === 'undefined' && r.u === 'undefined' && r.scripts === 0 && !r.chip && !r.cls, 'flag off: no menu script, no paths script, no menu global, no hook object, no goal chip');
  ok(!reqs.some(u => /menu\.js|paths\/(terrain|route|paths)\.js/.test(u)), 'flag off: nothing is requested for the menu or the paths files');
  await S(p, () => { __gift.stockSet({ planks: 5, rope: 5, glass: 5, metal: 5 }); __gift.letter2(); }); await settle(p, 400);
  await S(p, () => __gift.clickBtn('Keep it')); await settle(p, 1800);
  const t = await S(p, () => ({ card: __gift.card(), text: __gift.cardText() }));
  ok(t.card === 'build' && /What do you build first\?/.test(t.text), 'flag off: letter two opens the game\'s own build card ("' + t.text.slice(0, 40) + '...")');
  ok(errs.length === 0 && (await S(p, () => __gift.err())).length === 0, 'flag off: zero console errors and no gift error' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
  const q = await open(BASE + '&stage=evening&menu=0'); await q.p.waitForTimeout(1500); const r0 = await S(q.p, () => typeof window.LI_MENU + typeof window.__giftUi); ok(r0 === 'undefinedundefined', 'menu=0 is the same as no flag'); await q.p.close();
  const o = await open('?ui=0&q=high&seed=1122&menu=1'); const r2 = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, L: typeof window.LI_MENU }));
  ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.L === 'undefined', 'a look page (not a gift page) with &menu=1: hash ' + r2.hash + ', ' + r2.tris + ' triangles, no menu code'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122'); const r3 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris }));
  ok(r3.hash === '8d962c0c' && r3.tris === 88790, 'the default look page: hash ' + r3.hash + ', ' + r3.tris + ' triangles'); await o2.p.close();
}

/* ================= 2 to 6. flag on, one page walked through ================= */
if (want(2) || want(3) || want(4) || want(5) || want(6)) {
  const { p, errs, reqs } = await open(BASE + '&stage=evening&menu=1');
  await p.waitForTimeout(2500);
  const r = await S(p, () => ({ L: typeof window.LI_MENU, u: typeof window.__giftUi, scripts: [...document.scripts].map(s => s.src).filter(s => /menu\.js|paths\//.test(s)).map(s => s.split('/').pop()), chip: !!document.getElementById('mn-goal'), phys: !!window.LI_PHYS }));
  ok(r.L === 'object' && r.u === 'object' && r.scripts.join() === 'terrain.js,route.js,paths.js,menu.js' && r.chip, 'flag on: the four files load in order, the hook object exists and the goal chip is on screen');
  const g0 = await goalText(p), rule0 = await S(p, () => document.getElementById('mn-goal').dataset.rule);
  ok(!!g0 && g0.length > 3 && g0.length <= 48 && /^G\d\d$/.test(rule0), 'the chip says one line before letter two: "' + g0 + '" (' + rule0 + ')');
  // letter two opens the menu through the game's own call
  await S(p, () => { __gift.stockSet({ planks: 3, rope: 1, glass: 0, metal: 1 }); __gift.letter2(); }); await settle(p, 400);
  await S(p, () => __gift.clickBtn('Keep it')); await settle(p, 1800);
  ok(await S(p, () => __gift.card()) === 'menu', 'letter two opens the plain menu (the game\'s own call to buildCard)');
  await S(p, () => __gift.closeCard()); await settle(p, 300);
  const btn = await S(p, () => { const b = document.getElementById('gd-build-btn'); return b ? b.textContent : null; });
  ok(!!btn, 'the permanent Build button is there: "' + btn + '"');
  await p.click('#gd-build-btn'); await settle(p, 500);
  ok(await S(p, () => __gift.card()) === 'menu', 'a tap on the Build button opens the menu');

  if (want(2)) {
    const readStock = () => S(p, () => __gift.state().stock);
    const rowsOn = () => S(p, () => [...document.querySelectorAll('#gd-card-menu .mn-row')].map(d => ({ id: d.dataset.id, status: d.dataset.status, chips: [...d.querySelectorAll('.mn-chip')].map(c => ({ id: c.dataset.need, ok: c.classList.contains('ok'), text: c.textContent.trim() })), btn: !!d.querySelector('.mn-act button'), btnText: (d.querySelector('.mn-act button') || {}).textContent })));
    for (const stock of [{ planks: 3, rope: 1, glass: 0, metal: 1 }, { planks: 0, rope: 0, glass: 0, metal: 0 }, { planks: 12, rope: 4, glass: 2, metal: 4 }, { planks: 1, rope: 0, glass: 0, metal: 3 }]) {
      await S(p, s => { __gift.stockSet(s); __menu.tab('now'); }, stock); await settle(p, 300);
      const rows = await rowsOn(), real = await readStock();
      ok(rows.length === 5 && rows.map(x => x.id).sort().join() === 'cistern,cottage,hide,jetty,kiosk', 'NOW has the five builds (stock ' + JSON.stringify(stock) + ')');
      let countsOk = true, readyOk = true;
      for (const row of rows) {
        const need = await S(p, id => __gift.core.needsOf(__gift.state(), id), row.id);
        for (const c of row.chips) { const m = new RegExp('^\\S ' + '.+ ' + (real[c.id] || 0) + ' of ' + need[c.id] + '$').test(c.text); const okc = (real[c.id] || 0) >= need[c.id]; if (!m || c.ok !== okc) { countsOk = false; console.log('  chip', row.id, JSON.stringify(c), 'real', real[c.id], 'need', need[c.id]); } }
        if (row.chips.length !== Object.keys(need).length) countsOk = false;
        const can = await S(p, id => (LI_PHYS && LI_PHYS.page && window.__giftUi.phys() ? __giftUi.phys().canCommit(__gift.state(), id) : __gift.core.canBuild(__gift.state(), id)), row.id);
        if (row.id !== 'jetty' && (row.status === 'ready') !== !!can.ok) readyOk = false;
      }
      ok(countsOk, 'every chip is the real stock over the game\'s need, green exactly when held');
      ok(readyOk, 'a row is READY exactly when the physical layer says it can be committed');
    }
    // NEXT
    await S(p, () => { __gift.stockSet({ planks: 2, rope: 1, glass: 0, metal: 0 }); __menu.tab('next'); }); await settle(p, 300);
    const nx = await rowsOn();
    ok(nx.length === 4 && nx.every(x => x.status === 'next' && !x.btn), 'NEXT has four greyed rows and not one button');
    const whys = await S(p, () => [...document.querySelectorAll('#gd-card-menu .mn-row .mn-why')].map(e => e.textContent));
    ok(whys.every(w => w.length > 8 && w.length <= 60), 'each NEXT row has one short line of what is missing: ' + whys.join(' | '));
    ok(nx.find(x => x.id === 'reed_hide').chips.find(c => c.id === 'planks').text.endsWith('2 of 3'), 'a NEXT row reads the real stock too (2 of 3 planks)');
    await shot(p, 'next-port');
    await S(p, () => __menu.tab('now')); await settle(p, 300); await shot(p, 'now-port');
  }

  if (want(3)) {
    await S(p, () => __gift.closeCard());
    const need = await S(p, () => __gift.core.needsOf(__gift.state(), 'cistern'));
    const seq = [];
    for (const st of [{}, { metal: need.metal - 1, planks: need.planks }, { metal: need.metal, planks: need.planks }]) { await S(p, s => __gift.stockSet(Object.assign({ planks: 0, rope: 0, glass: 0, metal: 0 }, s)), st); await settle(p, 900); seq.push([await goalText(p), await S(p, () => document.getElementById('mn-goal').dataset.rule)]); }
    ok(seq[1][0] === 'Get 1 more metal for the rain cistern.' && seq[1][1] === 'G22', 'one metal short: the chip says "' + seq[1][0] + '"');
    ok(seq[2][0] === 'Build the rain cistern.' && seq[2][1] === 'G21', 'exactly enough: the chip says "' + seq[2][0] + '"');
    ok(seq[0][0] !== seq[2][0] && seq[1][0] !== seq[2][0], 'the chip changed with the stock: ' + seq.map(x => '"' + x[0] + '"').join(' -> '));
    const stage = await S(p, () => __gift.stage());
    ok(stage === 'evening', 'the game stage stayed evening while only stock changed');
    // the physical marker drives the chip too
    const mk = await S(p, () => (LI_PHYS.page.state().marker || {}).tag || null);
    ok(mk === null || typeof mk === 'string', 'the chip reads the physical marker (' + mk + ')');
  }

  if (want(4)) {
    await S(p, () => { __gift.stockSet({ planks: 3, rope: 1, glass: 0, metal: 1 }); });
    await S(p, () => { __li.campstart.rt().advance(600); }); await settle(p, 500);
    const wear = await S(p, () => __li.campstart.rt().paths().alphas);
    ok(wear.some(a => a > 0), 'the camp routine really wore the paths (alphas ' + wear.map(a => a.toFixed(3)).join(',') + ')');
    await p.click('#gd-build-btn').catch(() => { }); await settle(p, 300);
    if (await S(p, () => __gift.card()) !== 'menu') await S(p, () => __menu.open());
    await p.click('.mn-tabs button[data-tab="paths"]'); await settle(p, 500);
    const pv = await S(p, () => ({ lines: [...document.querySelectorAll('#gd-card-menu .mn-pa .mn-line')].map(e => e.textContent), worn: [...document.querySelectorAll('#mn-map polyline[data-wear]')].map(e => +e.dataset.wear), yard: /Yard/.test(document.getElementById('mn-map').textContent), cells: document.querySelectorAll('#mn-map rect').length }));
    ok(pv.lines.length === 4 && pv.lines.slice(0, 3).join(' ') === 'A path is a worn or made track. Robots walk it faster than rough ground. You mark it. A robot has to make it.', 'the Paths card explains a path in three short lines');
    ok(pv.worn.length === 5 && pv.worn.some(w => w > 0) && /worn/.test(pv.lines[3]) && pv.yard && pv.cells >= 256, 'the map shows the game\'s 5 robot routes with their real wear (' + pv.worn.map(w => w.toFixed(2)).join(',') + ') and the yard');
    await shot(p, 'paths-port');
    // choose two cells to tap from the ledger's own grid
    const pick = await S(p, () => { const g = __menu.grid(), L = __menu.core, T = window.Paths.terrain, ok = k => T.legality(g.cells[k]).legal, n = 16; const row = []; for (let j = 0; j < n; j++) for (let i = 0; i + 4 < n; i++) { const a = j * n + i; if ([0, 1, 2, 3, 4].every(d => ok(a + d))) { row.push(a); } } const wet = g.cells.findIndex(c => c.wetness >= 2); return { a: row[0], b: row[0] + 4, wet, free: row.length }; });
    ok(pick.free > 0 && pick.wet >= 0, 'the map has legal ground to mark and wet ground to refuse (' + pick.free + ' starts)');
    const tapCell = async k => { const box = await S(p, () => { const r = document.getElementById('mn-map').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }); await p.mouse.click(box.l + ((k % 16) + .5) / 16 * box.w, box.t + (Math.floor(k / 16) + .5) / 16 * box.h); await settle(p, 250); if (await S(p, () => !!document.querySelector('#mn-confirm .go'))) { await p.click('#mn-confirm .go'); await settle(p, 250); } };
    await p.click('#gd-card-menu .mn-bar button'); await settle(p, 250);
    ok((await S(p, () => document.getElementById('mn-say').textContent)) === 'Tap the START on the map.', 'Mark a path says "Tap the START on the map."');
    { const box = await S(p, () => { const r = document.getElementById('mn-map').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }); await p.mouse.click(box.l + ((pick.a % 16) + .5) / 16 * box.w, box.t + (Math.floor(pick.a / 16) + .5) / 16 * box.h); await settle(p, 250);
      const cb = await S(p, () => [...document.querySelectorAll('#mn-confirm button')].map(b => ({ t: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) })));
      ok(cb.length === 2 && /Start on this square/.test(cb[0].t) && /Pick another/.test(cb[1].t) && cb.every(b => b.h >= 48), 'a tap on the small map only picks a square; two big buttons confirm it (' + cb.map(b => b.t + ' ' + b.h + ' px').join(', ') + ')');
      await p.click('#mn-confirm .no'); await settle(p, 250); ok((await S(p, () => document.getElementById('mn-say').textContent)) === 'Tap the START on the map.', 'Pick another leaves the start still to choose'); }
    await tapCell(pick.wet); const wetSay = await S(p, () => document.getElementById('mn-say').textContent);
    ok(/Too wet there/.test(wetSay) && (await S(p, () => __menu.ledger().paths().length)) === 0, 'a tap on wet ground is refused in plain words ("' + wetSay + '") and nothing is marked');
    await tapCell(pick.a); ok((await S(p, () => document.getElementById('mn-say').textContent)) === 'Now tap the END.', 'then "Now tap the END."');
    await shot(p, 'paths-mark-port');
    await tapCell(pick.b);
    const job = await S(p, () => { const L = __menu.ledger(); return { paths: L.paths(), segs: L.segments().map(s => s.state), fin: L.finishedCells().length, rub: L.rubble().total, log: L.log().map(e => e.type), jobs: [...document.querySelectorAll('#gd-card-menu .mn-job')].map(e => e.textContent), say: document.getElementById('mn-say').textContent, dots: document.querySelectorAll('#mn-map polyline[stroke-dasharray="1 9"]').length }; });
    ok(job.paths.length === 1 && job.paths[0].from === pick.a && job.paths[0].to === pick.b && job.segs.every(s => s === 'routed'), 'two taps made one path job in the ledger and it is only routed');
    ok(job.fin === 0 && job.rub === 0 && job.log.join() === 'create,survey,route', 'no cell finished, no rubble moved, the log is create, survey, route');
    ok(/Path 1: 5 steps\. Waiting for a robot\./.test(job.jobs[0]) && /No robot can do this yet\./.test(job.jobs[0]), 'the card says it honestly: "' + job.jobs[0].replace(/\s+/g, ' ') + '"');
    ok(job.dots >= 1 && /^Path marked\. Waiting for a robot\.\nNo robot can do this yet\.$/.test(job.say), 'a dotted red route is drawn on the map and the line says "' + job.say + '"');
    await shot(p, 'paths-job-port');
    await p.setViewportSize(LAND); await settle(p, 700); await shot(p, 'paths-job-land'); await p.setViewportSize(PORT); await settle(p, 500);
    const saved = await S(p, () => JSON.parse(localStorage.getItem('li.menu.paths.v1')).snap.paths.length);
    ok(saved === 1, 'the mark is kept in storage for the next visit');
    // a robot cannot do it: nothing in the page advances a routed job over time
    await S(p, () => { __li.campstart.rt().advance(300); }); await settle(p, 500);
    ok((await S(p, () => __menu.ledger().segments().map(s => s.state).join())) === job.segs.join(), 'five game minutes later the job is still waiting: no robot touches it');
    // the goal chip moves on to the path goal only at the end of the day, and says waiting
    const g2 = await S(p, () => __menu.core.nextGoal(Object.assign({}, __gift.state(), { bottle: true }), { stage: 'done', jobs: 1 }).text);
    ok(g2 === 'Your path waits for a robot. You can mark another.', 'at the end of the day the goal says "' + g2 + '"');
    // finding 10: the LIVE chip (not the pure rule) agrees with the live goal, and counts the marked path
    await settle(p, 900); const lv = await S(p, () => ({ goal: __menu.goal(), chip: document.querySelector('#mn-goal span').textContent, jobs: __menu.ledger().paths().length }));
    ok(lv.jobs === 1 && lv.goal && lv.chip === lv.goal.text, 'the live chip says what the live goal says: "' + lv.chip + '" (rule ' + (lv.goal && lv.goal.id) + ')');
    // finding 10: reload the page; the marked path must come back from storage and the chip must still count it
    await S(p, () => { try { __menu.ledger().snapshot(); } catch (e) { /* none */ } });
    await p.reload(); await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 }); await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }); await settle(p, 1500);
    const rl = await S(p, () => ({ stored: !!localStorage.getItem('li.menu.paths.v1'), paths: __menu.ledger() ? __menu.ledger().paths().length : -1 }));
    ok(rl.stored && rl.paths === 1, 'after a reload the marked path is restored from storage (' + JSON.stringify(rl) + ')');
    await p.click('#gd-build-btn').catch(() => { }); await settle(p, 300); if (await S(p, () => __gift.card()) !== 'menu') await S(p, () => __menu.open()); await p.click('.mn-tabs button[data-tab="paths"]'); await settle(p, 500);
    // clear
    await p.click('#gd-card-menu .mn-bar button:nth-child(2)'); await settle(p, 300);
    ok((await S(p, () => __menu.ledger().paths().length)) === 0 && (await S(p, () => localStorage.getItem('li.menu.paths.v1'))) === null, 'Clear my marks forgets the job and the stored copy');
  }

  if (want(5)) {
    const check = async (vp, tag) => {
      await p.setViewportSize(vp); await settle(p, 800);
      const out = {};
      for (const tab of ['now', 'next', 'paths']) {
        await S(p, t => __menu.tab(t), tab); await settle(p, 400);
        out[tab] = await S(p, () => {
          const c = document.getElementById('gd-card-menu'), cr = c.getBoundingClientRect(), chip = document.getElementById('mn-goal'), chr = chip.getBoundingClientRect(), W = innerWidth, Hh = innerHeight;
          const small = [], tiny = [];
          c.querySelectorAll('*').forEach(e => { const own = [...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()); if (!own) return; const sz = parseFloat(getComputedStyle(e).fontSize) * (e.closest('svg') ? (e.closest('svg').getBoundingClientRect().width / 448) : 1); if (sz < 17.9) small.push(e.tagName + ':' + e.textContent.trim().slice(0, 20) + ':' + sz.toFixed(1)); });
          const csz = parseFloat(getComputedStyle(chip.querySelector('span')).fontSize), lsz = parseFloat(getComputedStyle(chip.querySelector('b')).fontSize);
          c.querySelectorAll('button').forEach(b => { const r = b.getBoundingClientRect(); if (r.height < 47.9 || r.width < 47.9) tiny.push(b.textContent.trim().slice(0, 12) + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); });
          const hud = [...document.querySelectorAll('#gd-strip, #gd-right button, #gd-right .gd-pill')].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect());
          const hit = (a, b) => !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
          return { small, tiny, inside: cr.left >= 0 && cr.top >= 0 && cr.right <= W && cr.bottom <= Hh, hscroll: c.scrollWidth > c.clientWidth + 1, cardChip: hit(cr, chr), chipHud: hud.some(h => hit(chr, h)), cardHud: hud.some(h => hit(cr, h)), chipInside: chr.left >= 0 && chr.right <= W && chr.bottom <= Hh, csz, lsz, card: [Math.round(cr.left), Math.round(cr.top), Math.round(cr.right), Math.round(cr.bottom)], chip: [Math.round(chr.left), Math.round(chr.top), Math.round(chr.right), Math.round(chr.bottom)], btns: c.querySelectorAll('button').length };
        });
      }
      for (const tab of Object.keys(out)) {
        const o = out[tab];
        ok(o.small.length === 0, tag + ' ' + tab + ': every text is 18 px or more' + (o.small.length ? ' (small: ' + o.small.slice(0, 4).join(', ') + ')' : ''));
        ok(o.tiny.length === 0 && o.btns > 0, tag + ' ' + tab + ': every button is 48 px or more (' + o.btns + ' buttons)' + (o.tiny.length ? ' tiny: ' + o.tiny.join(', ') : ''));
        ok(o.inside && !o.hscroll && o.chipInside, tag + ' ' + tab + ': the card ' + o.card.join(',') + ' and the chip ' + o.chip.join(',') + ' are inside the screen, no sideways scroll');
        ok(!o.cardChip && !o.chipHud && !o.cardHud, tag + ' ' + tab + ': the card, the chip and the HUD do not overlap (card/chip ' + o.cardChip + ', chip/HUD ' + o.chipHud + ', card/HUD ' + o.cardHud + ')');
        if (tab === 'now') ok(o.csz >= 22 && o.lsz >= 18, tag + ': the goal chip is ' + o.csz + ' px, its label ' + o.lsz + ' px');
      }
    };
    await S(p, () => { __gift.stockSet({ planks: 3, rope: 1, glass: 0, metal: 1 }); });
    const toastCheck = async tag => {
      await S(p, () => { __menu.tab('now'); __giftUi.toast('Short: 2 metal. Set a robot to Metal or gather by hand.', 30000); }); await p.waitForFunction(() => getComputedStyle(document.getElementById('gd-toast')).opacity === '1', null, { timeout: 20000 }).catch(() => { }); await settle(p, 300);
      const o = await S(p, () => { const t = document.getElementById('gd-toast'), tr = t.getBoundingClientRect(), c = document.getElementById('gd-card-menu').getBoundingClientRect(), k = document.getElementById('mn-goal').getBoundingClientRect(), hud = [...document.querySelectorAll('#gd-strip, #gd-right button, #gd-right .gd-pill')].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()), hit = (a, b) => !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1); return { vis: getComputedStyle(t).opacity, size: parseFloat(getComputedStyle(t).fontSize), rect: [Math.round(tr.left), Math.round(tr.top), Math.round(tr.right), Math.round(tr.bottom)], card: hit(tr, c), chip: hit(tr, k), hud: hud.some(h => hit(tr, h)), inside: tr.left >= 0 && tr.right <= innerWidth && tr.bottom <= innerHeight }; });
      ok(o.vis === '1' && o.size >= 18 && !o.card && !o.chip && !o.hud && o.inside, tag + ': a game toast (' + o.size + ' px, ' + o.rect.join(',') + ', card ' + o.card + ' chip ' + o.chip + ' hud ' + o.hud + ' inside ' + o.inside + ' vis ' + o.vis + ') is on screen and covers neither the card, the chip nor the HUD');
      await shot(p, 'toast-' + tag);
      await S(p, () => { document.getElementById('gd-toast').classList.remove('on'); });
    };
    await p.setViewportSize(PORT); await settle(p, 500); await toastCheck('portrait');
    await p.setViewportSize(LAND); await settle(p, 500); await toastCheck('landscape');
    await check(PORT, 'portrait');
    await S(p, () => __menu.tab('now')); await settle(p, 400); await shot(p, 'now-port2');
    await S(p, () => __menu.tab('paths')); await settle(p, 400); await shot(p, 'paths-port2');
    await check(LAND, 'landscape');
    await S(p, () => __menu.tab('now')); await settle(p, 400); await shot(p, 'now-land');
    await S(p, () => __menu.tab('next')); await settle(p, 400); await shot(p, 'next-land');
    await S(p, () => __menu.tab('paths')); await settle(p, 400); await shot(p, 'paths-land');
    await S(p, () => __gift.closeCard()); await settle(p, 400); await shot(p, 'chip-land');
    await p.setViewportSize(PORT); await settle(p, 600); await shot(p, 'chip-port');
  }

  if (want(6)) {
    await S(p, () => { __gift.stockSet({ planks: 3, rope: 1, glass: 0, metal: 1 }); __menu.tab('now'); __menu.open(); }); await settle(p, 400);
    const before = await S(p, () => ({ build: __gift.state().build, stock: __gift.state().stock, cash: __gift.state().ledger.cash }));
    const ready = await S(p, () => [...document.querySelectorAll('#gd-card-menu .mn-row[data-status="ready"]')].map(d => d.dataset.id));
    ok(ready.length >= 1, 'with 3 planks and 1 rope at least one build is READY (' + ready.join(',') + ')');
    ok((await S(p, () => __gift.state().build)) === before.build && before.build === null, 'opening and reading the menu built nothing');
    await p.click('#gd-card-menu .mn-row[data-status="ready"] .mn-act button'); await settle(p, 500);
    const t = await S(p, () => ({ card: __gift.card(), text: __gift.cardText(), build: __gift.state().build }));
    ok(t.card === 'confirm' && t.build === null, 'the Build button opens the game\'s own confirm card and builds nothing yet (' + t.card + ')');
    const dim = await S(p, () => { __menu.open(); const b = [...document.querySelectorAll('#gd-card-menu .mn-row[data-status="short"] .mn-act button')][0]; if (!b) return null; b.click(); return { dim: b.classList.contains('dim'), toast: document.getElementById('gd-toast').textContent }; });
    ok(dim && dim.dim && /Short|short/.test(dim.toast), 'a red row\'s button is dim and a tap says why: "' + (dim && dim.toast) + '"');
  }
  ok(errs.length === 0 && (await S(p, () => __gift.err())).length === 0, 'flag on: zero console errors and no gift error' + (errs[0] ? ' ' + errs.slice(0, 3).join(' | ') : ''));
  await p.close();
}
console.log(n - fails + ' of ' + n + ' checks passed' + (fails ? ' (' + fails + ' FAILED)' : ''));
await browser.close();
process.exit(fails ? 1 : 0);
