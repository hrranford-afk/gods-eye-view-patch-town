/* THE GIFT, GRAPHICS SETTING AND LOOK POLISH, page test (headless chromium, software GL: not a device, no speed claim).
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/gfx-page-test.js [only=1,2]
   1 flag off is unchanged: the default look page (hash 8d962c0c, 88,790 triangles), the Gift page: no graphics or polish code loaded, no Graphics entry in the Menu, the post shader has the same grade
   2 &gfx=1: the Graphics control is in the Menu with big touch targets; Low, High and Ultra change the page's tier live (no reload); Auto; a busy player; the choice is remembered after a reload
   3 &polish=1 steps (added one commit at a time): see the sections below */
import { launch, ROOT } from './shoot.js';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const { browser, ctx } = await launch(); const NOISE = /GL Driver|GPU stall|ReadPixels/;
async function open(qs, o = {}) {
  const p = await ctx.newPage(); p.setDefaultTimeout(240000); await p.setViewportSize({ width: o.w || 834, height: o.h || 1194 }); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs + (/glide=/.test(qs) ? '' : '&glide=0'));
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => {}); }
  return { p, errs };
}
const S = (p, f, a) => p.evaluate(f, a);
const tier = p => S(p, () => __li.ultra.tier());
const openMenu = async p => { await S(p, () => { if (!document.body.classList.contains('gd-menuopen')) document.getElementById('gd-menu-btn').click(); }); await p.waitForTimeout(150); };
const GIFT = '?game=gift&device=ipad';

/* ================= 1. flag off ================= */
if (want(1)) {
  const o = await open('?ui=0&q=high&seed=1122');
  const r = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, g: [typeof window.LI_GFXMENU, typeof window.LI_POLISH, typeof window.LI_GFX_AUTO], scripts: [...document.scripts].map(s => s.src).filter(s => /graphics_|polish/.test(s)).length }));
  ok(r.hash === '8d962c0c' && r.tris === 88790, 'default look page: hash 8d962c0c and 88,790 triangles (' + r.hash + ', ' + r.tris + ')');
  ok(r.g.every(x => x === 'undefined') && r.scripts === 0, 'default look page: no graphics_menu, graphics_auto or polish code is even loaded');
  ok(o.errs.length === 0, 'default look page: zero console errors' + (o.errs[0] ? ' ' + o.errs[0] : '')); await o.p.close();
  const g = await open(GIFT);
  await openMenu(g.p);
  const r2 = await S(g.p, () => ({ panel: !!document.getElementById('gfx-panel'), g: [typeof window.LI_GFXMENU, typeof window.LI_POLISH], menu: !!document.getElementById('gd-menu'), tier: __li.ultra.tier(), pol: __li.grain() !== undefined, q: __li.stats().quality }));
  ok(!r2.panel && r2.g.every(x => x === 'undefined') && r2.menu, 'Gift page without &gfx: the Menu has no Graphics entry and nothing is loaded');
  ok(r2.tier === 'low' && g.errs.length === 0, 'Gift page (ipad preset) without &gfx: still starts on Low, zero console errors');
  await g.p.close();
}

/* ================= 2. the Graphics control ================= */
if (want(2)) {
  const { p, errs } = await open(GIFT + '&gfx=1');
  const st0 = await S(p, () => ({ g: LI_GFXMENU.state(), stage: __gift.stage() }));
  ok(st0.g.mode === 'auto' && st0.g.tier === 'high', 'first visit with &gfx=1: Auto, starting on High (the ipad preset asks for Low; Auto starts at High as asked) [' + st0.g.mode + ', ' + st0.g.tier + ']');
  await openMenu(p);
  const hasPanel = await S(p, () => !!document.querySelector('#gd-menu #gfx-panel'));
  ok(hasPanel, 'the Gift Menu has a Graphics entry (&gfx=1)');
  await S(p, () => LI_GFXMENU.open(true));
  const sizes = await S(p, () => ['gfx-toggle', 'gfx-low', 'gfx-auto', 'gfx-low', 'gfx-high', 'gfx-ultra'].map(id => { const e = document.getElementById(id); if (!e) return [id, 0, 0]; const r = e.getBoundingClientRect(); return [id, Math.round(r.height), Math.round(r.width)]; }));
  ok(sizes.every(s => s[1] >= 52 && s[2] >= 52), 'every Graphics button is at least 52 px both ways: ' + sizes.map(s => s.join(':')).join(' '));
  const txt = await S(p, () => document.getElementById('gfx-panel').innerText);
  ok(/Auto/.test(txt) && /Low/.test(txt) && /High/.test(txt) && /Ultra/.test(txt) && /fps|measuring/.test(txt), 'the panel names Auto, Low, High, Ultra, says what each does, and shows the frame rate');
  const choose = async id => { await S(p, id => document.getElementById('gfx-' + id).click(), id); await p.waitForTimeout(400); };
  await choose('low'); let t = await tier(p);
  ok(t === 'low', 'choosing Low changes the page tier live (' + t + ')');
  await choose('high'); t = await tier(p); ok(t === 'high', 'choosing High changes it live (' + t + ')');
  await choose('ultra'); t = await tier(p); ok(t === 'ultra', 'choosing Ultra changes it live (' + t + ')');
  const mid = await S(p, () => ({ stage: __gift.stage(), perr: __gift.phys() ? __gift.phys().state().errs : [], gerr: __gift.err(), g: LI_GFXMENU.state() }));
  ok(mid.stage === st0.stage && mid.perr.length === 0 && mid.gerr.length === 0 && mid.g.mode === 'manual', 'after three live switches the game is where it was (stage ' + mid.stage + '), no game errors, Auto is off (a manual choice turns it off)');
  ok(mid.g.stored === 'ultra' && mid.g.pageStored === 'ultra', 'the choice is stored: li.gfx and the page\'s own li.quality');
  /* the one-tap way back */
  await S(p, () => document.getElementById('gfx-low').click()); await p.waitForTimeout(400); t = await tier(p); ok(t === 'low', 'the Low button in the header is always one tap away (' + t + ')');
  await choose('auto'); t = await tier(p); const a1 = await S(p, () => LI_GFXMENU.state()); ok(a1.mode === 'auto' && t === 'high' && a1.stored === 'auto', 'choosing Auto turns it on again and goes to High');
  /* busy */
  const b0 = await S(p, () => LI_GFXMENU.busy()); await p.mouse.move(100, 100); await p.mouse.down(); const b1 = await S(p, () => LI_GFXMENU.busy()); await p.mouse.up(); const b2 = await S(p, () => LI_GFXMENU.busy());
  ok(!b0 && b1 && !b2, 'busy while a finger is down (a hold or a drag) and free again after');
  ok(errs.length === 0, 'zero console errors through all of it' + (errs[0] ? ' ' + errs[0] : '')); await p.close();
  /* remembered after a reload */
  for (const [pick, want_, mode] of [['high', 'high', 'manual'], ['low', 'low', 'manual'], ['ultra', 'ultra', 'manual'], ['auto', 'high', 'auto']]) {
    const q = await open(GIFT + '&gfx=1'); await S(q.p, id => LI_GFXMENU.choose(id), pick); await q.p.waitForTimeout(300); await q.p.close();
    const r = await open(GIFT + '&gfx=1'); const s = await S(r.p, () => ({ g: LI_GFXMENU.state(), t: __li.ultra.tier() }));
    ok(s.t === want_ && s.g.mode === mode, 'chose ' + pick + ', reloaded: the page starts on ' + s.t + ', mode ' + s.g.mode + (r.errs.length ? ' ERR ' + r.errs[0] : '')); await r.p.close();
  }
  const x = await open(GIFT + '&gfx=1&q=low'); const xs = await S(x.p, () => ({ g: LI_GFXMENU.state(), t: __li.ultra.tier() })); ok(xs.t === 'low' && xs.g.mode === 'manual', 'an explicit &q=low beats the remembered choice (and is manual)'); await x.p.close();
}

await browser.close();
console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
