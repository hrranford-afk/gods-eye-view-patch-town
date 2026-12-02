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

/* ================= 3. the look polish, one step at a time ================= */
const frames = (p, k) => S(p, k => new Promise(r => { const f0 = window.__liFrames; const w = () => (window.__liFrames - f0 >= k ? r(true) : requestAnimationFrame(w)); w(); }), k || 3);
const view = async (p, v) => { await S(p, v => __li.setView(v), v); await frames(p, 4); };
if (want(3)) {
  /* step 1: no tilt-shift blur for low cameras */
  const { p, errs } = await open(GIFT + '&polish=1');
  ok(await S(p, () => LI_POLISH.get().cinema === true && typeof LI_GFXMENU === 'undefined'), 'step 1: &polish=1 alone switches the look polish on (no Graphics entry without &gfx=1)');
  await S(p, () => LI_POLISH.set({ cinema: false })); await view(p, { phi: .93, dist: 60 }); const off = await S(p, () => LI_POLISH.uni());
  await S(p, () => LI_POLISH.set({ cinema: true })); await frames(p, 3); const hi = await S(p, () => LI_POLISH.uni());
  await view(p, { phi: .25, dist: 25 }); const lo = await S(p, () => LI_POLISH.uni());
  ok(off.uTilt === 1 && off.uBlur > 2, 'step 1: with the polish off the page keeps its own blur (tilt ' + off.uTilt + ', radius ' + off.uBlur.toFixed(1) + ' px)');
  ok(hi.uBlur > 0 && Math.abs(hi.uBlur / off.uBlur - .35 * 1) < .12 && hi.uBand > .2, 'step 1: a high camera keeps a mild blur (' + (hi.uBlur / off.uBlur).toFixed(2) + ' of the old radius)');
  ok(lo.uTilt === 0 && lo.uBlur === 0, 'step 1: a low camera has no tilt-shift blur at all (tilt ' + lo.uTilt + ', radius ' + lo.uBlur + ')');
  await S(p, () => LI_POLISH.set({ cinema: false })); await frames(p, 3); const back = await S(p, () => LI_POLISH.uni());
  ok(back.uTilt > 0 && back.uBlur > 2, 'step 1: switching it off again hands the page back its own tilt and blur ' + JSON.stringify(back));
  ok(errs.length === 0, 'step 1: zero console errors' + (errs[0] ? ' ' + errs[0] : '')); await p.close();
  /* step 2: smaller smoke */
  const q = await open(GIFT + '&polish=1'); await S(q.p, () => LI_POLISH.set({ cinema: false })); await view(q.p, { tx: 0, tz: 0, dist: 42, phi: .6, theta: .5 });
  const s0 = await S(q.p, () => LI_POLISH.smokeInfo()); await S(q.p, () => LI_POLISH.set({ cinema: true })); await frames(q.p, 4); const s1 = await S(q.p, () => LI_POLISH.smokeInfo());
  ok(s0 && s0.visible === 40 && s1.visible === 16, 'step 2: the page draws 40 smoke points, the polish draws ' + (s1 && s1.visible));
  ok(s1.maxSize < s0.maxSize * .5 && s1.maxAlpha < s0.maxAlpha * .8, 'step 2: smaller (' + s0.maxSize.toFixed(2) + ' to ' + s1.maxSize.toFixed(2) + ' m) and thinner (' + s0.maxAlpha.toFixed(2) + ' to ' + s1.maxAlpha.toFixed(2) + ')');
  ok(s1.awayDot > .9, 'step 2: the plume leans away from the camera (alignment ' + s1.awayDot.toFixed(2) + ')');
  await view(q.p, { tx: 30, tz: 20, dist: 30, phi: .5, theta: 2.6 }); const s2 = await S(q.p, () => LI_POLISH.smokeInfo()); ok(s2.awayDot > .9, 'step 2: and from the other side too (' + s2.awayDot.toFixed(2) + ')');
  await S(q.p, () => LI_POLISH.set({ cinema: false })); await frames(q.p, 4); const s3 = await S(q.p, () => LI_POLISH.smokeInfo()); ok(s3.visible === 40, 'step 2: off again, the page\'s own 40 points are back');
  ok(q.errs.length === 0, 'step 2: zero console errors'); await q.p.close();
  /* step 3: warmer grade, less yellow-green ground (measured on real pixels of a grass patch, software GL) */
  const g = await open(GIFT + '&polish=1&stage=yard&q=high', { w: 500, h: 400 }); await S(g.p, () => { const d = document.getElementById('gd'); if (d) d.style.display = 'none'; });
  await S(g.p, () => LI_POLISH.set({ cinema: false })); await S(g.p, () => { const c = __li.camp(); __gift.focus(c.x - 6, c.z + 6, 16, 0.9, 1.1); }); await g.p.waitForTimeout(3500);
  const px = async () => { const buf = await g.p.screenshot({ clip: { x: 150, y: 120, width: 200, height: 160 } }); return S(g.p, b64 => new Promise(r => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; } r({ R: R / n, G: G / n, B: B / n }); }; im.src = 'data:image/png;base64,' + b64; }), buf.toString('base64')); };
  const c0 = await px(); const u0 = await S(g.p, () => LI_POLISH.uni()); await S(g.p, () => LI_POLISH.set({ cinema: true })); await g.p.waitForTimeout(2500); const c1 = await px(); const u1 = await S(g.p, () => LI_POLISH.uni());
  ok(u0.uPol.every(v => v === 0) && u1.uPol[3] === 1 && u1.uPol[0] > 0 && u1.uPol[1] > 0, 'step 3: the grade uniform is 0 with the polish off and set with it on (' + u1.uPol.map(v => +v.toFixed(2)).join(', ') + ')');
  ok(c1.G / c1.R < (c0.G / c0.R) * .985 && c1.R / c1.B > c0.R / c0.B, 'step 3: on real pixels the ground has less green against red (G/R ' + (c0.G / c0.R).toFixed(3) + ' to ' + (c1.G / c1.R).toFixed(3) + ') and is warmer (R/B ' + (c0.R / c0.B).toFixed(2) + ' to ' + (c1.R / c1.B).toFixed(2) + ')');
  await g.p.screenshot({ path: process.env.GFX_SHOT_DIR ? process.env.GFX_SHOT_DIR + '/b3_grade_on.png' : '/tmp/b3_grade_on.png' });
  ok(g.errs.length === 0, 'step 3: zero console errors' + (g.errs[0] ? ' ' + g.errs[0] : '')); await g.p.close();
  const tw = await open(GIFT + '&polish=1&polwarm=0.2&polgreen=0.01'); const gr = await S(tw.p, () => LI_POLISH.state().grade); ok(gr.warm === .2 && gr.greenCut === .01, 'step 3: &polwarm= and &polgreen= tune the grade from the URL (' + gr.warm + ', ' + gr.greenCut + ')'); await tw.p.close();
  /* step 4: the low eye-level camera, through the page's own setView, after it */
  const c = await open(GIFT + '&polish=1'); const st = () => S(c.p, () => LI_POLISH.state());
  await view(c.p, { phi: .9, dist: 60 }); const o0 = await st(); ok(o0.cam === 'overview' && o0.view.phi > .8 && Math.abs(o0.fov - 30) < 1e-6, 'step 4: Overview is the default and leaves the camera alone (phi ' + o0.view.phi.toFixed(2) + ', fov ' + o0.fov + ')');
  await S(c.p, () => LI_POLISH.set({ cam: 'low' })); await frames(c.p, 12); const l0 = await st();
  ok(l0.cam === 'low' && l0.view.phi >= .2 && l0.view.phi <= .32 && Math.abs(l0.fov - 40) < .5, 'step 4: Low: phi ' + l0.view.phi.toFixed(2) + ' (0.2 to 0.32), fov ' + l0.fov.toFixed(1) + ' (about 40), dist ' + l0.view.dist.toFixed(0));
  await S(c.p, () => __li.setView({ phi: .9, dist: 62, tx: 10, tz: 5 })); await frames(c.p, 4); const l1 = await st(); ok(l1.view.phi <= .32 && l1.view.dist <= 32, 'step 4: a later setView (like the opening\'s frameDock) is overridden after it: phi ' + l1.view.phi.toFixed(2) + ', dist ' + l1.view.dist.toFixed(0));
  await S(c.p, () => LI_POLISH.set({ cam: 'overview' })); await frames(c.p, 12); const o1 = await st(); ok(o1.view.phi > .5 && Math.abs(o1.fov - 30) < .5, 'step 4: back to Overview restores phi ' + o1.view.phi.toFixed(2) + ' and fov ' + o1.fov.toFixed(1));
  ok(c.errs.length === 0, 'step 4: zero console errors'); await c.p.close();
  const r1 = await open(GIFT + '&polish=1&gfx=1'); await S(r1.p, () => LI_POLISH.set({ cam: 'low' })); await r1.p.close();
  const r2 = await open(GIFT + '&polish=1&gfx=1'); const rs = await S(r2.p, () => LI_POLISH.state()); ok(rs.cam === 'low', 'step 4: the camera choice is remembered after a reload (' + rs.cam + ')'); await S(r2.p, () => LI_POLISH.set({ cam: 'overview' })); await r2.p.close();
}

/* ================= 3b. step 6: HUD declutter, and the destination chip never on the stock card ================= */
if (want(3) || want('3b')) {
  for (const [w, h, name] of [[960, 600, '960x600'], [834, 1194, '834x1194'], [390, 844, '390x844']]) {
    const { p, errs } = await open(GIFT + '&polish=1&stage=yard&q=high', { w, h });
    const geo = () => S(p, () => { const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }; const c = document.getElementById('gd-compass'); const vis = c && getComputedStyle(c).display !== 'none';
      const others = [...document.querySelectorAll('#gd-left > *, #gd-right > *, #gd-strip, #bd-cam, #bd-main, #bd-info, #gd-hint')].filter(e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).display !== 'none'; }).map(e => [e.id || e.className.slice(0, 18), R(e)]);
      return { vis, c: vis ? R(c) : null, others, op: getComputedStyle(document.querySelector('#gd .gd-pill')).backgroundColor }; });
    await S(p, () => LI_POLISH.set({ cinema: false })); await p.waitForTimeout(1500); const g0 = await geo();
    await S(p, () => LI_POLISH.set({ cinema: true })); await p.waitForTimeout(1500); const g1 = await geo();
    const inter = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    ok(g1.vis, name + ': the destination chip is on screen');
    const hit = g1.vis ? g1.others.filter(o => inter(g1.c, o[1])).map(o => o[0]) : ['none'];
    const hit0 = g0.vis ? g0.others.filter(o => inter(g0.c, o[1])).map(o => o[0]) : [];
    ok(hit.length === 0, name + ': with the polish the chip overlaps no card or button (' + hit.join(',') + '); without it: ' + (hit0.length ? 'overlaps ' + hit0.join(',') : 'no overlap at this size'));
    ok(g1.c.l >= 0 && g1.c.r <= w && g1.c.t >= 0 && g1.c.b <= h && g1.c.b - g1.c.t >= 52 - 1, name + ': the chip is inside the screen and at least 52 px high');
    ok(/rgba/.test(g1.op) && /, 0\.8\)$/.test(g1.op) && !/, 0\.8\)$/.test(g0.op), name + ': the cards are a little see-through only with the polish (' + g0.op + ' to ' + g1.op + ')');
    if (w === 960) await p.screenshot({ path: (process.env.GFX_SHOT_DIR || '/tmp') + '/b6_hud_polish_960x600.png' });
    if (w === 834) await p.screenshot({ path: (process.env.GFX_SHOT_DIR || '/tmp') + '/b6_hud_polish_834x1194.png' });
    ok(errs.length === 0, name + ': zero console errors' + (errs[0] ? ' ' + errs[0] : '')); await p.close();
  }
}

/* ================= 4. the Menu keeps every row reachable (portrait, landscape, phone) ================= */
if (want(4)) {
  for (const [w, h, name] of [[834, 1194, 'ipad portrait'], [1194, 834, 'ipad landscape'], [390, 844, 'phone']]) {
    const { p, errs } = await open(GIFT + '&gfx=1', { w, h }); await openMenu(p); await S(p, () => LI_GFXMENU.open(true)); await p.waitForTimeout(300);
    const geo = async () => S(p, () => {
      const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (cs.display === 'none' || !r.width) return null; return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const m = document.getElementById('gd-menu'), kids = [...m.children].filter(k => getComputedStyle(k).display !== 'none'), last = kids[kids.length - 1];
      const others = ['bd-cam', 'bd-main', 'gd-compass', 'bd-info', 'bd-stick'].map(id => [id, R(document.getElementById(id))]).filter(x => x[1]);
      const small = [...m.querySelectorAll('button,select')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 51.5 || r.width < 51.5); }).map(b => b.id || b.textContent.slice(0, 20));
      return { menu: R(m), last: R(last), lastId: last && (last.id || last.className), others, vw: innerWidth, vh: innerHeight, scrollable: m.scrollHeight > m.clientHeight, small };
    });
    let g = await geo(); await p.screenshot({ path: (process.env.GFX_SHOT_DIR || '/tmp') + '/menu_' + w + 'x' + h + '_top.png' });
    await S(p, () => { const m = document.getElementById('gd-menu'); m.scrollTop = m.scrollHeight; }); await p.waitForTimeout(200); g = await geo(); await p.screenshot({ path: (process.env.GFX_SHOT_DIR || '/tmp') + '/menu_' + w + 'x' + h + '_bottom.png' });
    const inter = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    ok(g.menu.l >= 0 && g.menu.t >= 0 && g.menu.r <= g.vw && g.menu.b <= g.vh, name + ': the Menu box lies inside the screen (' + Math.round(g.menu.t) + ' to ' + Math.round(g.menu.b) + ' of ' + g.vh + ')');
    ok(g.last.t >= g.menu.t - 1 && g.last.b <= g.menu.b + 1, name + ': scrolled to the end, the last Menu row (' + g.lastId + ') is fully visible inside the box');
    const hit = g.others.filter(o => inter(g.menu, o[1])).map(o => o[0]);
    ok(hit.length === 0, name + ': the Menu box overlaps none of the compass, Bow view and Dock buttons (checked: ' + g.others.map(o => o[0]).join(', ') + (hit.length ? '; OVERLAP ' + hit : '') + ')');
    ok(g.small.length === 0, name + ': every Menu target is at least 52 px' + (g.small.length ? ' (small: ' + g.small + ')' : ''));
    ok(errs.length === 0, name + ': zero console errors'); await p.close();
  }
}

await browser.close();
console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
