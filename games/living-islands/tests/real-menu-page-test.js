/* THE REAL MENU (&level=1), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/real-menu-page-test.js
   1 &level=1: the Menu button opens the build list (rows with needs, a "Short:" line where stock is short); no tester text is visible; sound sits below the list
   2 sizes: every button and slider in the menu card 48 px or more, every text 18 px or more
   3 the Build button on a ready row goes to the game's own confirm card and builds nothing
   4 &level=1&dev=1: the tester tools are visible
   5 no &level=1: the Menu is as before (tester tools, no build list, no menu script); zero console errors throughout */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=low&device=ipad&giftsave=1&glide=0&stage=evening';
async function open(qs) {
  const c2 = await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = []; p.setDefaultTimeout(240000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 });
  await p.evaluate(() => { __gift.stockSet({ planks: 5, rope: 5, glass: 5, metal: 0 }); __gift.letter2(); }); await p.waitForTimeout(400);
  await p.evaluate(() => __gift.clickBtn('Keep it')); await p.waitForTimeout(2200);
  await p.evaluate(() => { __gift.closeCard(); }); await p.waitForTimeout(500);   /* close what letter two opened; the test presses Menu itself */
  return { p, errs };
}
const pressMenu = async p => { await p.evaluate(() => document.getElementById('gd-menu-btn').click()); await p.waitForTimeout(1200); };
/* visible: has a box, no display:none / visibility:hidden / zero opacity on it or any ancestor */
const VIS = 'const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === "none" || c.visibility === "hidden" || +c.opacity === 0) return false; } return true; };';
const TEXT = '(e => [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(""))';
const testerSeen = p => p.evaluate('(() => { ' + VIS + ' const own = ' + TEXT + '; return [...document.querySelectorAll("#gd *")].filter(e => vis(e) && (/Test: skip to|Test controls|Hide test controls|Start: (Easy|Normal)/.test(own(e)) || /Test: skip to/.test(e.getAttribute("aria-label") || "") || e.id === "gd-skip" || e.id === "gd-easy-btn" || e.id === "gd-dev-btn")).map(e => e.id || own(e).slice(0, 30)); })()');

/* ===== 1, 2, 3: &level=1 ===== */
{
  const { p, errs } = await open(BASE + '&level=1');
  await pressMenu(p);
  const r = await p.evaluate('(() => { ' + VIS + ' const rows = [...document.querySelectorAll("#gd .mn-card .mn-row")]; const s = document.querySelector("#gd .mn-card .mn-sound"), l = rows[rows.length - 1]; return { card: __gift.card(), rows: rows.map(r => ({ id: r.dataset.id, status: r.dataset.status, chips: r.querySelectorAll(".mn-chip").length, why: (r.querySelector(".mn-why") || {}).textContent || "", vis: vis(r) })), sound: !!(s && s.querySelector("#gs-panel")), below: !!(s && l && (l.compareDocumentPosition(s) & 4)) }; })()');
  ok(r.card === 'menu', '&level=1: pressing Menu opens the build list card (card: ' + r.card + ')');
  ok(r.rows.length === 5 && r.rows.every(x => x.vis && x.chips >= 1), '&level=1: five visible build rows, each with its needs (' + r.rows.map(x => x.id + ':' + x.chips).join(' ') + ')');
  const sh = r.rows.find(x => /^Short: \d+ [a-z]+/.test(x.why));
  ok(!!sh, '&level=1: a short row says plainly what is short ("' + (sh ? sh.why : '') + '")');
  ok(r.rows.some(x => x.status === 'ready'), '&level=1: a ready row exists too (' + r.rows.map(x => x.status).join(',') + ')');
  ok(r.sound && r.below, '&level=1: the sound controls are in the card, below the build list');
  const t = await testerSeen(p);
  ok(t.length === 0, '&level=1: no tester tool is visible' + (t.length ? ' (' + t.join(',') + ')' : ''));
  const z = await p.evaluate('(() => { ' + VIS + ' const own = ' + TEXT + '; const bad = { btn: [], txt: [] }; const scope = [...document.querySelectorAll("#gd .mn-card"), document.getElementById("gd-menu-btn")];'
    + ' scope.forEach(root => { [root, ...root.querySelectorAll("*")].forEach(e => { if (!vis(e)) return; const r = e.getBoundingClientRect(), c = getComputedStyle(e);'
    + ' if (/^(BUTTON|SELECT)$/.test(e.tagName) || (e.tagName === "INPUT" && e.type === "range")) { if (r.height < 47.5) bad.btn.push((e.id || own(e) || e.tagName).slice(0, 20) + " " + Math.round(r.height)); }'
    + ' if (own(e).trim() && parseFloat(c.fontSize) < 17.99) bad.txt.push(own(e).trim().slice(0, 20) + " " + c.fontSize); }); }); return bad; })()');
  ok(z.btn.length === 0, '&level=1: every button and slider is 48 px tall or more' + (z.btn.length ? ' (' + z.btn.join('; ') + ')' : ''));
  ok(z.txt.length === 0, '&level=1: every text in the menu is 18 px or more' + (z.txt.length ? ' (' + z.txt.join('; ') + ')' : ''));
  const before = await p.evaluate(() => JSON.stringify(__gift.state().build));
  await p.evaluate(() => { document.querySelector('#gd .mn-card .mn-row[data-status="ready"] .mn-act button').click(); }); await p.waitForTimeout(900);
  const c = await p.evaluate(() => ({ card: __gift.card(), build: JSON.stringify(__gift.state().build) }));
  ok(c.card === 'confirm' && c.build === before, '&level=1: Build opens the game\'s own confirm card and builds nothing yet (card: ' + c.card + ')');
  ok(errs.length === 0 && (await p.evaluate(() => __gift.err())).length === 0, '&level=1: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
}
/* ===== 4: &level=1&dev=1 ===== */
{
  const { p, errs } = await open(BASE + '&level=1&dev=1');   /* &dev=1 is the page's old crowded HUD: no Menu button, every tester button on show */
  const j = (await testerSeen(p)).join(',');
  ok(/gd-skip/.test(j), '&level=1&dev=1: the tester tools are visible (' + j + ')');
  await p.evaluate(() => document.getElementById('gd-build-btn').click()); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !!document.querySelector('#gd .mn-card .mn-row')), '&level=1&dev=1: the Build button opens the build list');
  ok(errs.length === 0, '&level=1&dev=1: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
}
/* ===== 5: no flag ===== */
{
  const { p, errs } = await open(BASE);
  await pressMenu(p);
  const r = await p.evaluate(() => ({ L: typeof window.LI_MENU, card: document.querySelector('#gd .mn-card') ? 1 : 0 }));
  const j = (await testerSeen(p)).join(',');
  ok(r.L === 'undefined' && r.card === 0, 'no &level=1: no menu script and no build list from the Menu button');
  ok(/gd-skip/.test(j) && /gd-dev-btn/.test(j) && /gd-easy-btn/.test(j), 'no &level=1: the Menu shows the tester tools as before (' + j + ')');
  ok(errs.length === 0, 'no &level=1: zero console errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
}
await browser.close();
console.log(n - fails + ' of ' + n + ' checks passed' + (fails ? ' (' + fails + ' FAILED)' : ''));
process.exit(fails ? 1 : 0);
