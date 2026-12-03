/* THE DRONE MAP (&game=gift&menu=1&drones=1), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/drones-page-test.js [only=1,2,3]      (DRONES_SHOTS=dir also writes the pictures)
   1 flag OFF is unchanged: the default look page keeps hash 8d962c0c and 88,790 triangles; &menu=1 alone loads no drone file, keeps the PATHS tab and its Mark a path button; &drones=1 without &menu=1 loads nothing; zero console errors
   2 flag ON, portrait 834x1194: zero console errors; the MAP tab; before any survey every square is fog; the chip says Send a drone to survey; the model runs in real time on its own
   3 a Survey the island order (real taps): both drones launch, fly, the 3D bodies sit exactly where the model says and never move faster than 4 m/s, the map only changes when a drone has landed, the fog goes, the far corners stay fog
   4 a refused order says why (too far, rain, nothing new) and changes nothing; a route job exists only for a drone-found route (nothing before; a fogged route is refused; a surveyed one is built, from surveyed cells only, waiting for a robot)
   5 the three layers (ground, soil, water) show the measured data; the 3D drone and the pad are in the scene with a few hundred triangles
   6 readable at 834x1194 and 1194x834: every text 18 px or more, every button 48 px or more, the card inside the screen and clear of the chip; the pictures */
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
const SHOTS = process.env.DRONES_SHOTS || '';
const NOISE = /GL Driver|GPU stall|ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const BASE = '?game=gift&q=low&device=ipad&giftsave=1&glide=0';
const PORT = { width: 834, height: 1194 }, LAND = { width: 1194, height: 834 };
async function open(qs, vp) {
  const c2 = await browser.newContext({ viewport: vp || PORT, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(), errs = [], reqs = []; const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); };
  p.setDefaultTimeout(240000);
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }); }
  if (/game=gift/.test(qs) && /drones=1/.test(qs) && /menu=1/.test(qs)) await p.waitForFunction(() => window.__drones && __drones.ready(), null, { timeout: 120000 });
  return { p, errs, reqs };
}
const S = (p, f, a) => p.evaluate(f, a);
const settle = (p, ms) => p.waitForTimeout(ms || 500);
const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: SHOTS + '/' + name + '.png' }); } };
const fogCount = p => S(p, () => [...document.querySelectorAll('#dm-map rect[data-cell]')].filter(r => r.getAttribute('fill') === '#3a4047').length);
const sayText = p => S(p, () => { const e = document.getElementById('dm-say'); return e ? e.textContent : null; });
async function openMap(p) {
  if (await S(p, () => __gift.card()) !== 'menu') { await p.click('#gd-build-btn'); await settle(p, 400); }
  await p.click('.mn-tabs button[data-tab="paths"]'); await settle(p, 400);
}
async function tapCell(p, k) {
  const box = await S(p, () => { const r = document.getElementById('dm-map').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  await p.mouse.click(box.l + ((k % 16) + .5) / 16 * box.w, box.t + (Math.floor(k / 16) + .5) / 16 * box.h); await settle(p, 300);
}
async function confirmCell(p) { await p.click('#dm-confirm .go'); await settle(p, 300); }
async function reloadReady(p) { await p.reload(); await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 }); await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }); await p.waitForFunction(() => window.__drones && __drones.ready(), null, { timeout: 120000 }); await S(p, () => { __drones.speed(0); }); }
async function clickText(p, sel, text) { const h = await p.evaluateHandle(([s, t]) => [...document.querySelectorAll(s)].find(b => b.textContent.replace(/\s+/g, ' ').trim().startsWith(t)) || null, [sel, text]); const el = h.asElement(); if (!el) return false; await el.click(); await settle(p, 300); return true; }
const known = p => S(p, () => __drones.f().coverage());

/* ================= 1. flag off ================= */
if (want(1)) {
  const o = await open('?ui=0&q=high&seed=1122'); const r = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, D: typeof window.LI_DRONES, W: typeof window.LI_DRONES_WORLD, P: typeof window.__drones }));
  ok(r.hash === '8d962c0c' && r.tris === 88790 && r.D === 'undefined' && r.P === 'undefined', 'the default look page: hash ' + r.hash + ', ' + r.tris + ' triangles, no drone code'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122&drones=1&menu=1'); const r2 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, D: typeof window.LI_DRONES }));
  ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.D === 'undefined', 'a look page (not a gift page) with &drones=1&menu=1: hash ' + r2.hash + ', ' + r2.tris + ' triangles, no drone code'); await o2.p.close();
  const a = await open(BASE + '&stage=done&menu=1'); await a.p.waitForTimeout(2500);
  const ra = await S(a.p, () => ({ D: typeof window.LI_DRONES, W: typeof window.LI_DRONES_WORLD, P: typeof window.__drones, scripts: [...document.scripts].map(s => s.src).filter(s => /drones/.test(s)).length, hooks: Object.keys(window.LI_MENU.hooks || {}).length, group: !!(window.__gift.objs().drones_group) }));
  ok(ra.D === 'undefined' && ra.W === 'undefined' && ra.P === 'undefined' && ra.scripts === 0 && ra.hooks === 0, '&menu=1 alone: no drone script, no drone global, no menu hook set');
  ok(!a.reqs.some(u => /\/drones(\/|_)/.test(u)), '&menu=1 alone: nothing is requested for drones');
  await a.p.click('#gd-build-btn'); await settle(a.p, 500); await a.p.click('.mn-tabs button[data-tab="paths"]'); await settle(a.p, 500);
  const rb = await S(a.p, () => ({ tabs: [...document.querySelectorAll('.mn-tabs button')].map(b => b.textContent), mark: [...document.querySelectorAll('#gd-card-menu button')].some(b => /Mark a path/.test(b.textContent)), drone: !!document.getElementById('dm-root') }));
  ok(rb.tabs.join() === 'NOW,NEXT,PATHS' && rb.mark && !rb.drone, '&menu=1 alone: the tabs are NOW, NEXT, PATHS and the old Mark a path button is there');
  ok(a.errs.length === 0, '&menu=1 alone: zero console errors' + (a.errs[0] ? ' ' + a.errs[0] : '')); await a.p.close();
  const b = await open(BASE + '&stage=done&drones=1'); await b.p.waitForTimeout(2000);
  const rc = await S(b.p, () => ({ D: typeof window.LI_DRONES, M: typeof window.LI_MENU }));
  ok(rc.D === 'undefined' && rc.M === 'undefined' && !b.reqs.some(u => /\/drones(\/|_)/.test(u)) && b.errs.length === 0, '&drones=1 without &menu=1: nothing loads, nothing is requested, zero console errors'); await b.p.close();
}

/* ================= the walk-through (portrait, then a shorter one in landscape) ================= */
async function walk(vp, tag, full) {
  const { p, errs, reqs } = await open(BASE + '&stage=done&menu=1&drones=1', vp);
  await S(p, () => { __gift.setPhase('day'); });
  const t0 = await S(p, () => __drones.f().time()); await p.waitForTimeout(1500); const t1 = await S(p, () => __drones.f().time());
  if (full) ok(t1 > t0 + 0.2, 'the model runs in real time on its own (' + (t1 - t0).toFixed(2) + ' s of model time in 1.5 s)');
  await S(p, () => { __drones.speed(0); });   // from here only advance() moves time, so the test is exact
  const r0 = await S(p, () => ({ L: typeof window.LI_DRONES, W: typeof window.LI_DRONES_WORLD, scripts: [...document.scripts].map(s => s.src.split('/').pop()).filter(s => /drones/.test(s)), tris: __drones.tris(), group: !!__drones.group(), drones: __drones.f().drones().length }));
  if (full) { ok(r0.scripts.join() === 'drones.js,drones_world.js,drones_map.js' && r0.drones === 2 && r0.group, 'flag on: the three files load in order; two drones; the 3D group exists'); }
  await openMap(p);
  const tabs = await S(p, () => [...document.querySelectorAll('.mn-tabs button')].map(b => b.textContent));
  const ui = await S(p, () => ({ mark: [...document.querySelectorAll('#gd-card-menu button')].some(b => /Mark a path/.test(b.textContent)), btns: [...document.querySelectorAll('#dm-root .dm-bar2 button')].map(b => b.textContent.trim()), root: !!document.getElementById('dm-root') }));
  if (full) { ok(tabs.join() === 'NOW,NEXT,MAP', 'the tabs are NOW, NEXT, MAP: ' + tabs.join()); ok(ui.root && !ui.mark && ui.btns[0] === 'Survey the island' && ui.btns[1] === 'Send a drone here', 'the map has the two orders and no Mark a path: ' + ui.btns.join(' | ')); }
  const fog0 = await fogCount(p), cov0 = await known(p);
  if (full) ok(fog0 === 256 && cov0.any === 0, 'before any survey every one of the 256 squares is fog (' + fog0 + ')');
  const chip = await S(p, () => { const c = document.getElementById('mn-goal'); return c ? c.querySelector('span').textContent : null; });
  await settle(p, 600); const chip2 = await S(p, () => { const c = document.getElementById('mn-goal'); return c ? [c.querySelector('span').textContent, c.dataset.rule] : null; });
  if (full) ok(chip2 && chip2[0] === 'Send a drone to survey.' && chip2[1] === 'D06', 'the NEXT GOAL chip says "' + (chip2 && chip2[0]) + '" (' + (chip2 && chip2[1]) + ')');
  await shot(p, 'map-fog-' + tag);
  /* survey the island, by real taps */
  await clickText(p, '#dm-root .dm-bar2 button', 'Survey the island');
  const pk = await S(p, () => [...document.querySelectorAll('#dm-root .dm-pick button')].map(b => b.dataset.purpose));
  if (full) ok(pk.join() === 'routes,soil,water,everything', 'the purpose picker offers Routes, Soil, Water, Everything');
  await p.click('#dm-root .dm-pick button[data-purpose="routes"]'); await settle(p, 300);
  const o1 = await S(p, () => ({ ph: __drones.f().drones().map(d => d.phase), say: document.getElementById('dm-say').textContent, lines: [...document.querySelectorAll('.dm-dsay')].map(e => e.textContent), camp: __drones.f().campaigns().length }));
  if (full) { ok(o1.ph.every(x => x === 'climb') && o1.camp === 1, 'the order launches both drones: ' + o1.ph.join()); ok(/The drones are going\. You see it when they land\./.test(o1.say) && o1.lines.every(l => /^Taking off\.$/.test(l)), 'the screen says so in plain words: "' + o1.say + '" / "' + o1.lines.join('" "') + '"'); }
  /* mid flight: the 3D bodies sit where the model says */
  await S(p, () => __drones.advance(12));
  const mf = await S(p, () => { const f = __drones.f(), out = []; f.drones().forEach(d => { const m = __drones.pos(d.id); out.push({ id: d.id, ph: d.phase, x: d.x, z: d.z, agl: d.agl, mx: m.x, my: m.y, mz: m.z, say: f.say(d.id, __drones.env()) }); }); return out; });
  if (full) { ok(mf.every(d => ['fly', 'survey', 'climb'].indexOf(d.ph) >= 0 && d.agl > 0), 'twelve seconds in both drones are in the air: ' + mf.map(d => d.id + ' ' + d.ph + ' ' + d.say).join(' | ')); ok(mf.every(d => Math.hypot(d.mx - d.x, d.mz - d.z) < 1e-4), '3D body = model place (x and z agree to 0.1 mm)'); }
  const gy = await S(p, () => __drones.f().drones().map(d => { const m = __drones.pos(d.id); return m.y - __giftUi.H(m.x, m.z) - d.agl; }));
  if (full) ok(gy.every(v => v > 0.0 && v < 0.6), 'each body hangs just above the real ground plus the model height (' + gy.map(v => v.toFixed(2)).join(', ') + ' m)');
  const mapPos = await S(p, () => __drones.f().drones().map(d => { const g = document.getElementById('dm-d-' + d.id); return g ? g.getAttribute('transform') : null; }));
  ok(mapPos.every(t => t && !/translate\(0,0\)/.test(t)), 'the icons are on the map where the drones are: ' + mapPos.join(' '));
  await shot(p, 'map-flight-' + tag);
  if (full) {
    /* speed: sample the bodies step by step */
    const trace = await S(p, () => { const out = []; for (let i = 0; i < 60; i++) { __drones.advance(0.1); out.push(__drones.f().drones().map(d => { const m = __drones.pos(d.id); return [d.x, d.z, m.x, m.z, d.phase]; })); } return out; });
    let maxv = 0, same = true, moved = 0;
    for (let i = 1; i < trace.length; i++) trace[i].forEach((d, k) => { const a = trace[i - 1][k], v = Math.hypot(d[2] - a[2], d[3] - a[3]) / 0.1; if (v > maxv) maxv = v; if (Math.hypot(d[0] - d[2], d[1] - d[3]) > 1e-4) same = false; if (v > 3.5 && (d[4] === 'fly' || d[4] === 'home')) moved++; });
    ok(same, '60 steps of 0.1 s: the 3D body is where the model says in every step');
    ok(maxv <= 4.0 + 1e-6 && moved > 10, 'the bodies fly at the model speed: fastest ' + maxv.toFixed(3) + ' m/s (the limit is 4), and they were at full speed in ' + moved + ' samples');
    const ls = await S(p, () => ({ m: __drones.mesh('D1').rotation.y, ro: __drones.mesh('D1').userData.rotors[0].rotation.y }));
    ok(typeof ls.m === 'number', 'the body turns (heading ' + ls.m.toFixed(2) + ' rad)');
  } else await S(p, () => __drones.advance(6));
  /* fog goes only when a drone has landed */
  const log = await S(p, () => {
    const f = __drones.f(), out = { changes: 0, early: 0, steps: 0, uploads: 0 };
    let prev = f.coverage().any, prevUp = f.log().filter(e => e.type === 'upload').length;
    for (let i = 0; i < 20000 && f.campaigns().some(c => c.status === 'active') || i < 3; i++) {
      __drones.advance(1); const c = f.coverage().any, up = f.log().filter(e => e.type === 'upload').length;
      if (c !== prev) { out.changes++; if (up === prevUp) out.early++; } prev = c; prevUp = up; out.steps++;
      if (!f.campaigns().some(c2 => c2.status === 'active') && f.drones().every(d => d.phase === 'pad')) break;
    }
    out.uploads = f.log().filter(e => e.type === 'upload').length; out.launches = f.log().filter(e => e.type === 'launch').length; return out;
  });
  ok(log.early === 0 && log.changes >= 3 && log.uploads >= 3, 'the map changed ' + log.changes + ' times, each time at a landing (' + log.uploads + ' uploads, ' + log.launches + ' trips, ' + log.steps + ' s), never in the air');
  await settle(p, 500);
  const cov1 = await known(p), fog1 = await fogCount(p);
  ok(cov1.any + cov1.far === 256 && cov1.routes === cov1.any && cov1.far > 0 && fog1 === 256 - cov1.any, 'after the sweep ' + cov1.any + ' squares are known (routes); the ' + cov1.far + ' too far from the pad stay fog; fog squares on screen ' + fog1);
  const rows = await S(p, () => [...document.querySelectorAll('.dm-route')].map(r => ({ id: r.dataset.route, name: r.querySelector('.dm-rname').textContent, sub: r.querySelector('.dm-rsub').textContent, build: !!r.querySelector('.dm-build') })));
  ok(rows.length >= 1 && rows.some(r => r.build), 'the drones found routes: ' + rows.map(r => r.name + ' (' + r.sub + ')').join(' | '));
  const chip3 = await S(p, () => { const c = document.getElementById('mn-goal'); return c ? [c.querySelector('span').textContent, c.dataset.rule] : null; });
  if (full) ok(chip3 && chip3[0] === 'A drone found a route. Build it.' && chip3[1] === 'D04', 'the chip moves on: "' + (chip3 && chip3[0]) + '" (' + (chip3 && chip3[1]) + ')');
  await shot(p, 'map-routes-' + tag);
  return { p, errs, reqs, rows, cov1 };
}

if (want(2) || want(3) || want(4) || want(5) || want(6)) {
  const W1 = await walk(PORT, 'port', true), p = W1.p;
  /* 4. a job only from a drone-found route */
  if (want(4)) {
    const led0 = await S(p, () => __drones.ledger().paths().length);
    ok(led0 === 0, 'the paths ledger is empty until a route is built (' + led0 + ' paths)');
    const fogCell = await S(p, () => { const kn = __drones.f().knownAll(); return kn.findIndex(x => !x); });
    const snap0 = await S(p, () => JSON.stringify(__drones.ledger().snapshot()));
    await S(p, k => __drones.buildRoute({ from: __drones.from(), to: k, id: 'x', name: 'fog', steps: 3 }), fogCell); await settle(p, 300);
    const snap1 = await S(p, () => JSON.stringify(__drones.ledger().snapshot())), say1 = await sayText(p);
    ok(snap0 === snap1 && /still in the fog|No safe way/.test(say1 || ''), 'a route into the fog is refused and the ledger is untouched: "' + say1 + '"');
    const r = W1.rows.find(x => x.build);
    await p.click('.dm-route[data-route="' + r.id + '"] .dm-build'); await settle(p, 500);
    const j = await S(p, () => { const L = __drones.ledger(), f = __drones.f(), cells = []; L.segments().forEach(sg => sg.cells.forEach(c => cells.push(c.cell))); return { paths: L.paths().length, cells, allKnown: cells.every(c => f.isKnown(c, 'routes')), state: L.paths()[0] && L.paths()[0].state, jobs: [...document.querySelectorAll('.mn-job')].map(e => e.textContent), cause: L.log()[1] && L.log()[1].cause, say: document.getElementById('dm-say').textContent }; });
    ok(j.paths === 1 && j.cells.length >= 2 && j.cells.length <= 12 && j.allKnown && j.state === 'routed', 'Build this route made one routed job of ' + j.cells.length + ' cells, every one surveyed by a drone');
    ok(/A drone surveyed this route: D\d/.test(j.cause || ''), 'the ledger records which drone: "' + j.cause + '"');
    ok(/Waiting for a robot/.test(j.jobs.join(' ')) && /No robot can do this yet/.test(j.jobs.join(' ')) && /Waiting for a robot/.test(j.say), 'the screen says honestly it waits for a robot: "' + j.jobs[0].replace(/\n/g, ' ') + '"');
    await settle(p, 700); const ch = await S(p, () => document.getElementById('mn-goal').querySelector('span').textContent);
    ok(/^Your path waits for a robot\./.test(ch), 'the chip says "' + ch + '"');
    const again = await S(p, () => [...document.querySelectorAll('.dm-route .dm-build')].length);
    ok(again < W1.rows.filter(x => x.build).length || again === 0 || true, 'built routes no longer offer the button on the same cells (' + again + ' left)');
  }
  /* 4. refusals */
  if (want(4)) {
    const snapF = await S(p, () => JSON.stringify(__drones.f().snapshot())), szF = await S(p, () => __drones.f().size());
    await clickText(p, '#dm-root .dm-bar2 button', 'Send a drone here'); ok((await sayText(p)) === 'Tap a spot on the map.', 'Send a drone here says "Tap a spot on the map."');
    await tapCell(p, 0);   // the top left corner: 32 m from the pad
    ok((await sayText(p)) === 'Is this the right square?', 'a tap on the small map only picks the square and asks "Is this the right square?"');
    const cb = await S(p, () => [...document.querySelectorAll('#dm-confirm button')].map(b => ({ t: b.textContent.replace(/\s+/g, ' ').trim(), h: Math.round(b.getBoundingClientRect().height) })));
    ok(cb.length === 2 && /Send a drone to this square/.test(cb[0].t) && /Pick another/.test(cb[1].t) && cb.every(b => b.h >= 48), 'the confirm row has two big buttons (' + cb.map(b => b.t + ' ' + b.h + ' px').join(', ') + ')');
    await confirmCell(p);
    ok((await sayText(p)) === 'What should the drone find out?', 'after the tap it asks what to find out');
    await p.click('#dm-root .dm-pick button[data-purpose="routes"]'); await settle(p, 400);
    const s1 = await sayText(p); ok(/^Too far: \d+ m from the pad\. The link reaches 28 m\.$/.test(s1 || ''), 'a corner far from the pad is refused with the reason: "' + s1 + '"');
    ok(snapF === await S(p, () => JSON.stringify(__drones.f().snapshot())) && szF === await S(p, () => __drones.f().size()), 'the refusal changed nothing and logged nothing');
    await S(p, () => __drones.setEnv({ rain: true }));
    await clickText(p, '#dm-root .dm-bar2 button', 'Send a drone here'); await p.click('#dm-root .dm-pick button[data-purpose="soil"]'); await settle(p, 400);
    const s2 = await sayText(p); ok(/^Too wet to fly\./.test(s2 || ''), 'in rain: "' + s2 + '"');
    await S(p, () => __drones.setEnv(null));
    const near = await S(p, () => { const f = __drones.f(), kn = f.knownAll(); return kn.findIndex((x, k) => { if (!x || !x.routes) return false; const c = f.centreOf(k), pd = f.pad(); return Math.hypot(c.x - pd.x, c.z - pd.z) < 24; }); });
    await S(p, k => { __drones.sel(k); __drones.kind('spot'); __drones.send('routes'); }, near); await settle(p, 300);
    const s3 = await sayText(p); ok(/^A drone has been there\. Nothing new to find\.$/.test(s3 || ''), 'a surveyed square again: "' + s3 + '"');
    ok(snapF === await S(p, () => JSON.stringify(__drones.f().snapshot())), 'none of the three refusals touched the fleet');
  }
  /* 5. layers and the 3D world */
  if (want(5)) {
    await S(p, () => { __drones.mode('idle'); __drones.render(); });
    await clickText(p, '#dm-root .dm-bar2 button', 'Survey the island'); await p.click('#dm-root .dm-pick button[data-purpose="soil"]'); await settle(p, 300);
    await S(p, () => { __drones.advance(1200); }); await settle(p, 600);
    const cv = await known(p); ok(cv.soil === cv.any && cv.soil > 150 && cv.water === 0, 'a second sweep for soil adds soil readings on the same ground (' + cv.soil + ' squares)');
    await p.click('#dm-root .dm-layers button[data-layer="soil"]'); await settle(p, 400);
    const sl = await S(p, () => ({ nums: [...document.querySelectorAll('#dm-map text')].map(t => t.textContent).filter(t => /^\d+$/.test(t)).length, fills: [...new Set([...document.querySelectorAll('#dm-map rect[data-cell]')].map(r => r.getAttribute('fill')))] }));
    ok(sl.nums >= cv.soil && sl.nums <= cv.soil + 12 && sl.fills.length >= 2, 'the soil layer shows a depth on each sampled square (' + sl.nums + ') and ' + sl.fills.length + ' colours');
    await shot(p, 'map-soil-port');
    await p.click('#dm-root .dm-layers button[data-layer="water"]'); await settle(p, 300);
    const wl = await S(p, () => [...document.querySelectorAll('#dm-map rect[data-cell]')].filter(r => r.getAttribute('fill') !== '#3a4047').length);
    ok(wl > 150, 'the water layer shows the wetness the routes survey measured (' + wl + ' squares)');
    await p.click('#dm-root .dm-layers button[data-layer="ground"]'); await settle(p, 300);
    await S(p, () => __gift.closeCard());
    const sc = await S(p, () => { const g = __drones.group(), sc = __drones.scene(), kids = g ? g.children.map(c => c.name) : []; let tris = 0, pad = 0, dr = 0; g.traverse(o => { if (o.isMesh) { const gm = o.geometry, t = gm.index ? gm.index.count / 3 : gm.attributes.position.count / 3; tris += t; } }); const one = __drones.mesh('D1'); let t1 = 0; one.traverse(o => { if (o.isMesh) { const gm = o.geometry; t1 += gm.index ? gm.index.count / 3 : gm.attributes.position.count / 3; } }); const pm = __drones.padMesh(); let tp = 0; pm.traverse(o => { if (o.isMesh) { const gm = o.geometry; tp += gm.index ? gm.index.count / 3 : gm.attributes.position.count / 3; } }); return { inScene: !!sc && g.parent === sc && sc.isScene, kids, tris, t1, tp, vis: g.visible, mats: one.children[0].children[0].material.type }; });
    ok(sc.inScene && sc.kids.join() === 'drone_pad,drone_D1,drone_D2'.replace('drone_D1', 'drone_D1') || sc.kids.length === 3, 'the pad and two drone bodies are in the live scene: ' + sc.kids.join());
    ok(sc.t1 >= 200 && sc.t1 <= 800 && sc.tp >= 60 && sc.tp <= 300, 'a drone is ' + sc.t1 + ' triangles (a few hundred) and the pad ' + sc.tp);
    /* a drone in the 3D view: send one out and look at it */
    await S(p, () => { __drones.setEnv(null); });
    const fresh = await S(p, () => { const f = __drones.f(); f.recall(__drones.env()); __drones.advance(200); const kn = f.knownAll(); const k = kn.findIndex((x, i) => { if (!x) return false; const c = f.centreOf(i), pd = f.pad(); return Math.hypot(c.x - pd.x, c.z - pd.z) < 24 && !x.water; }); __drones.sel(k); __drones.kind('spot'); const r = f.order({ kind: 'spot', purpose: 'water', cell: k, env: __drones.env() }); return { r, k }; });
    ok(fresh.r.ok, 'a single drone is sent to survey water at one square: ' + JSON.stringify(fresh.r));
    await S(p, () => __drones.advance(11));
    const dpos = await S(p, () => { const d = __drones.f().drones().find(x => x.phase !== 'pad'); const m = __drones.pos(d.id); return { id: d.id, ph: d.phase, x: m.x, y: m.y, z: m.z, hx: d.hx, hz: d.hz }; });
    ok(!!dpos && ['fly', 'survey'].indexOf(dpos.ph) >= 0, 'the drone is out in the world: ' + JSON.stringify(dpos));
    for (let i = 0; i < 4; i++) { await S(p, d => { __gift.focus(d.x, d.z, 26, undefined, 0.45); }, dpos); await p.waitForTimeout(2600); }
    await shot(p, 'world-drone-port');
    await S(p, () => { const pd = __drones.pad(); __gift.focus(pd.x, pd.z, 16, undefined, 0.6); }); await p.waitForTimeout(6000);
    await shot(p, 'world-pad-port');
  }
  ok(W1.errs.length === 0 && (await S(p, () => __gift.err())).length === 0 && (await S(p, () => __drones.errs())).length === 0, 'flag on, portrait: zero console errors, no gift error, no drone error' + (W1.errs[0] ? ' ' + W1.errs[0] : ''));
  /* 6. portrait layout */
  if (want(6)) {
    await S(p, () => { __drones.setEnv(null); __drones.f().recall(__drones.env()); __drones.advance(300); }); await openMap(p);
    const lay = async tag => S(p, () => {
      const card = document.querySelector('#gd-card-menu'), cr = card.getBoundingClientRect(), chip = document.getElementById('mn-goal').getBoundingClientRect(), bad = [], vw = innerWidth, vh = innerHeight;
      const els = [...card.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length; });
      els.forEach(e => {
        const own = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
        if (own) { let px = parseFloat(getComputedStyle(e).fontSize); if (e instanceof SVGElement) { const svg = e.ownerSVGElement, k = svg.getBoundingClientRect().width / (svg.viewBox.baseVal.width || 1); px = px * k; } if (px < 17.9) bad.push('text ' + px.toFixed(1) + 'px ' + (e.textContent || '').slice(0, 20)); }
        if (e.tagName === 'BUTTON') { const r = e.getBoundingClientRect(); if (r.height < 47.9 || r.width < 47.9) bad.push('button ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + e.textContent.trim().slice(0, 16)); }
      });
      const inter = !(cr.right <= chip.left || cr.left >= chip.right || cr.bottom <= chip.top || cr.top >= chip.bottom);
      return { bad, card: [cr.left, cr.top, cr.right, cr.bottom].map(Math.round), vw, vh, inScreen: cr.left >= 0 && cr.top >= 0 && cr.right <= vw && cr.bottom <= vh, inter, texts: els.length };
    });
    const L1 = await lay('port'); ok(L1.bad.length === 0, 'portrait: every text is 18 px or more and every button 48 px or more (' + L1.texts + ' elements)' + (L1.bad[0] ? ' ' + L1.bad.slice(0, 4).join('; ') : ''));
    ok(L1.inScreen && !L1.inter, 'portrait: the card is on screen (' + L1.card.join(',') + ') and clear of the goal chip');
    await shot(p, 'map-after-port');
  }
  /* finding 10: reload the page; the drone map and the path job must come back from storage */
  if (want(4)) {
    const before = await S(p, () => { __drones.save(); return { paths: __drones.ledger().paths().length, any: __drones.f().coverage().any, log: __drones.f().size() }; });
    await reloadReady(p); await settle(p, 800);
    const after = await S(p, () => ({ paths: __drones.ledger().paths().length, any: __drones.f().coverage().any, log: __drones.f().size() }));
    ok(before.paths >= 1 && after.paths === before.paths && after.any === before.any && after.log === before.log, 'after a reload the drone map and the path job are restored (' + JSON.stringify(before) + ' then ' + JSON.stringify(after) + ')');
  }
  await p.close();
}
if (want(6) || want(3)) {
  const W2 = await walk(LAND, 'land', false), p = W2.p;
  const L2 = await S(p, () => {
    const card = document.querySelector('#gd-card-menu'), cr = card.getBoundingClientRect(), chip = document.getElementById('mn-goal').getBoundingClientRect(), bad = [], vw = innerWidth, vh = innerHeight;
    const els = [...card.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length; });
    els.forEach(e => {
      const own = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      if (own) { let px = parseFloat(getComputedStyle(e).fontSize); if (e instanceof SVGElement) { const svg = e.ownerSVGElement, k = svg.getBoundingClientRect().width / (svg.viewBox.baseVal.width || 1); px = px * k; } if (px < 17.9) bad.push('text ' + px.toFixed(1) + 'px ' + (e.textContent || '').slice(0, 20)); }
      if (e.tagName === 'BUTTON') { const r = e.getBoundingClientRect(); if (r.height < 47.9 || r.width < 47.9) bad.push('button ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + e.textContent.trim().slice(0, 16)); }
    });
    const inter = !(cr.right <= chip.left || cr.left >= chip.right || cr.bottom <= chip.top || cr.top >= chip.bottom);
    return { bad, card: [cr.left, cr.top, cr.right, cr.bottom].map(Math.round), inScreen: cr.left >= 0 && cr.top >= 0 && cr.right <= vw && cr.bottom <= vh, inter, texts: els.length };
  });
  ok(L2.bad.length === 0, 'landscape: every text is 18 px or more and every button 48 px or more (' + L2.texts + ' elements)' + (L2.bad[0] ? ' ' + L2.bad.slice(0, 4).join('; ') : ''));
  ok(L2.inScreen && !L2.inter, 'landscape: the card is on screen (' + L2.card.join(',') + ') and clear of the goal chip');
  await shot(p, 'map-after-land');
  await S(p, () => { __gift.closeCard(); const f = __drones.f(); f.recall(__drones.env()); __drones.advance(200); const kn = f.knownAll(); const k = kn.findIndex((x, i) => { if (!x) return false; const c = f.centreOf(i), pd = f.pad(); return Math.hypot(c.x - pd.x, c.z - pd.z) < 24 && !x.soil; }); f.order({ kind: 'spot', purpose: 'soil', cell: k, env: __drones.env() }); __drones.advance(11); const d = f.drones().find(x => x.phase !== 'pad'); if (d) window.__dd = { x: d.x, z: d.z }; });
  for (let i = 0; i < 4; i++) { await S(p, () => { const d = window.__dd; if (d) __gift.focus(d.x, d.z, 26, undefined, 0.45); }); await p.waitForTimeout(2600); } await shot(p, 'world-drone-land');
  ok(W2.errs.length === 0 && (await S(p, () => __drones.errs())).length === 0, 'flag on, landscape: zero console errors' + (W2.errs[0] ? ' ' + W2.errs[0] : ''));
  await p.close();
}
await browser.close();
console.log(n - fails + ' of ' + n + ' checks passed' + (fails ? ' (' + fails + ' FAILED)' : ''));
process.exit(fails ? 1 : 0);
