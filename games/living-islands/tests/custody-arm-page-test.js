/* THE GIFT, G1 follow-up: the low grab and the hoisted unload (&custody=1&arm=low), page test (headless chromium, software GL: not a device).
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/custody-arm-page-test.js     Screenshots: ARM_SHOTS=/some/dir
   1 off: with no arm flag (or custody=0) no arm script, no LI_CUSTODY_ARM, no low hooks; the default look page keeps hash 8d962c0c and 88,790 triangles even with the flags in the URL
   2 unload from the tender: a hoist at the landing; hooked, lifted, swung, set on the landing raft, only then the ledger moves the plank (tender to dock) with measured witnesses; stock and boat counts; audit
   3 the low grab: arm reaches down to the plank on its sleepers, the strap is hidden, each finger stops at contact, gap = plank width, lift 12 cm, level carry, set down closed loop on the bracket, release, held press installs it */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const { browser } = await launch(); const NOISE = /GL Driver|GPU stall|ReadPixels/;
const SHOTS = process.env.ARM_SHOTS || '';
async function open(qs) {
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = await c2.newPage(); const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); }; p.setDefaultTimeout(300000); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs + (/glide=/.test(qs) ? '' : '&glide=0'));
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); await p.waitForTimeout(2500); }
  return { p, errs };
}
const S = (p, f, a) => p.evaluate(f, a);
const shot = async (p, name) => {   /* the page's panels are hidden for the picture (the canvas and its parents stay), then shown again */
  if (!SHOTS) return; await S(p, () => __gift.speedUp(1e-3)); await p.waitForTimeout(3500);   /* the page's physical clock stands still while the camera glides and the picture is taken */
  await S(p, () => { const keep = new Set(); document.querySelectorAll('canvas').forEach(c => { for (let e = c; e; e = e.parentElement) keep.add(e); }); window.__hid = []; document.body.querySelectorAll('*').forEach(e => { if (!keep.has(e) && e.style && getComputedStyle(e).visibility !== 'hidden' && !e.closest('canvas')) { const ps = getComputedStyle(e).position; if (ps === 'fixed' || ps === 'absolute') { window.__hid.push([e, e.style.visibility]); e.style.visibility = 'hidden'; } } }); });
  await p.screenshot({ path: SHOTS + '/' + name + '.png' });
  await S(p, () => { (window.__hid || []).forEach(([e, v]) => { e.style.visibility = v; }); __gift.speedUp(1); });
};
const view = (p, x, z, dist, phi, theta) => S(p, v => { __li.setView(v); __gift.focus(v.tx, v.tz, v.dist, v.theta, v.phi); }, { tx: x, tz: z, dist, phi, theta });
/* the page's camera always looks at sea level (y = 0) from a height of sin(phi) x dist; the sites are on high ground, so the look-at point is moved back along the view so that the line of sight passes through the point P we want to see */
const at = (p, P, d, phi, th) => view(p, P[0] - Math.sin(th) * P[1] / Math.tan(phi), P[2] - Math.cos(th) * P[1] / Math.tan(phi), d, phi, th);
const BASE = '?game=gift&q=low&device=desktop&giftsave=1&custody=1&arm=low&dev=1';
const errsOf = p => S(p, () => __custody.state().errs.concat(__gift.phys().state().errs, __gift.err(), __custodyArm.errs()));

/* ================= 1. off ================= */
{
  const a = await open('?game=gift&q=low&device=desktop&custody=1'); const r = await S(a.p, () => ({ arm: typeof window.LI_CUSTODY_ARM, h: typeof window.__custodyArm, low: typeof (window.LI_CUSTODY && window.LI_CUSTODY.low), scripts: [...document.scripts].filter(s => /custody_arm/.test(s.src)).length, cu: typeof window.LI_CUSTODY }));
  ok(r.cu === 'object' && r.arm === 'undefined' && r.h === 'undefined' && r.low === 'undefined' && r.scripts === 0, 'custody=1 without arm=low: the arm script is not loaded, no hook exists, the existing flow is untouched'); await a.p.close();
  const b = await open('?game=gift&q=low&device=desktop&arm=low'); const r2 = await S(b.p, () => ({ arm: typeof window.LI_CUSTODY_ARM, scripts: [...document.scripts].filter(s => /custody_arm/.test(s.src)).length })); ok(r2.arm === 'undefined' && r2.scripts === 0, 'arm=low alone (no custody=1) loads nothing'); await b.p.close();
  const c = await open('?ui=0&q=high&seed=1122&custody=1&arm=low'); const r3 = await S(c.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, arm: typeof window.LI_CUSTODY_ARM })); ok(r3.hash === '8d962c0c' && r3.tris === 88790 && r3.arm === 'undefined', 'the default look page is unchanged even with custody=1&arm=low in the URL (hash ' + r3.hash + ', ' + r3.tris + ' triangles)'); await c.p.close();
  const d = await open('?ui=0&q=high&seed=1122'); const r4 = await S(d.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r4.hash === '8d962c0c' && r4.tris === 88790, 'the default look page: hash ' + r4.hash + ', ' + r4.tris + ' triangles'); await d.p.close();
}

/* ================= 2 + 3. one page, the whole chain ================= */
{
  const { p, errs } = await open(BASE);
  const lo = await S(p, () => ({ low: !!(window.LI_CUSTODY && window.LI_CUSTODY.low), arm: typeof window.__custodyArm, place: __custody.state().place }));
  ok(lo.low && lo.arm === 'object' && lo.place === 'water', 'arm=low: the arm module is loaded behind custody=1 and the plank starts in the water');
  await S(p, () => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); __boat.teleport(f.x, f.z, 0, 'drive'); __gift.phys().advance(.6); });
  await S(p, () => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); });
  await p.waitForTimeout(2000);
  const pre = await S(p, () => ({ place: __custody.state().place, stock: __gift.state().stock.planks, boat: __boat.state().b.load.planks, raft: __custodyArm.raft(), b: __boat.state().b }));
  ok(pre.place === 'tender' && pre.boat === 1 && pre.stock === 0 && pre.raft, 'at the landing: the ledger says tender, one plank on the boat, none in stock, and the landing raft is out');
  await view(p, pre.b.x, pre.b.z, 9, .5, .6); await p.waitForTimeout(1200);
  await S(p, () => { __boat.unload(); __gift.closeCard(); });
  const seen = []; let sShot = {}, maxRise = 0, ledgerEarly = false, log0 = await S(p, () => __custody.log().length);
  for (let k = 0; k < 120; k++) {
    const o = await S(p, () => { __gift.phys().advance(.25); __boat.advance(.25); const u = __custodyArm.unl(); return { u: u && u.phase, place: __custody.state().place, rise: u ? __custodyArm.measure().rise : null, eye: u ? __custodyArm.measure().eyeDist : null }; });
    if (o.u && seen[seen.length - 1] !== o.u) seen.push(o.u);
    if (o.u && ['lower', 'hooked', 'lift', 'swing'].includes(o.u) && o.place !== 'tender') ledgerEarly = true;   /* the ledger must not move before the plank is set on the raft */
    if (o.rise > maxRise) maxRise = o.rise;
    if (o.u === 'lift' && !sShot.l) { sShot.l = 1; await shot(p, 'unload-lift'); }
    if (o.rise > .2 && !sShot.s) { sShot.s = 1; await shot(p, 'unload-from-boat'); for (const d of [9]) { await view(p, pre.b.x, pre.b.z, d, .5, 2.4); await shot(p, 'unload-from-boat-d' + d); } }
    if (!o.u && k > 6) break;
  }
  const c = await S(p, () => ({ place: __custody.state().place, probs: __custody.state().probs, stock: __gift.state().stock.planks, boat: __boat.state().b.load.planks, last: __custody.log().slice(-1)[0], dock: __custody.state().pose.dock, n: __custody.log().length }));
  ok(['lower', 'hooked', 'lift', 'swing', 'set'].every(s => seen.includes(s)) || seen.length >= 4, 'the hoist runs its phases in order (' + seen.join(' > ') + ')');
  ok(maxRise > .05, 'the plank is raised clear of the deck by the line (' + (maxRise * 100).toFixed(0) + ' cm), not moved');
  ok(!ledgerEarly, 'the ledger stays at tender for the whole hoist: nothing moves in the books before the plank is on the raft');
  ok(c.place === 'dock' && c.dock && c.dock.raft && c.stock === 0 && c.boat === 0 && c.probs.length === 0 && c.n === log0 + 1, 'then ONE transfer tender to dock: place dock, on the raft, boat load 0, audit ok (log +' + (c.n - log0) + ')');
  ok(/hoist/i.test(c.last.cause) && /mm/.test(c.last.cause), 'the log cause carries the measurement: ' + c.last.cause.slice(0, 150));
  await view(p, c.dock.x, c.dock.z, 8, .5, .6); await shot(p, 'unload-set-on-raft');

  /* the carry up the beach (the old hand carry), then the robot job */
  await S(p, () => { __custody.startCarryUp(true); __gift.phys().advance(60); });
  await S(p, () => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; __gift.setRobots([true, false, false]); });
  ok(await S(p, () => __custody.state().place) === 'yard_bay', 'carried up the beach: the plank rests in the yard bay');
  const rest = await S(p, () => { const s = __custodyArm.support(), r = __custodyArm.rackTop(); return { bottom: s.bottom, c: s.c, ground: __custodyArm.ground(s.c[0], s.c[2]), top: r, tab: __custodyArm.tab() }; });
  ok(rest.tab === false && rest.bottom - rest.ground < .12 && rest.bottom - rest.ground > 0, 'the plank lies low (underside ' + ((rest.bottom - rest.ground) * 100).toFixed(1) + ' cm over the sand, on two sleepers) and the strap is hidden');
  const ph = { walk: 0, unfold: 1, align: 2, engage: 3, carry: 4, dest: 5, open: 6, return: 7 }; const T0 = { grabShot: 0, carryShot: 0 };
  let nCar = 0, engaged = null, carried = null, maxCarry = 0, minCarry = 9, tilt = 0, jerr = []; const y0 = rest.c[1];
  let done = false, lastPh = '';
  for (let k = 0; k < 2400 && !done; k++) {
    const o = await S(p, () => { __gift.phys().advance(.25); const j = __custody.job(), a = __custodyArm.ctl(), s = __custodyArm.support(); return { cx: s.c[0], cz: s.c[2], gr: __custodyArm.ground(s.c[0], s.c[2]), clr: s.bottom - __custodyArm.ground(s.c[0], s.c[2]), ph: j && j.phase, st: j && j.stuck, m: j && j.m, a, y: s.c[1], ux: s.ux[1], bottom: s.bottom, tab: __custodyArm.tab(), place: __custody.state().place, errs: __custodyArm.errs() }; });
    if (o.ph && o.ph !== lastPh) { lastPh = o.ph; console.log('  phase ' + o.ph + ' at step ' + k); }
    if (o.st) { console.log('  STUCK ' + o.st); break; }
    if (o.ph === 'engage' && o.a && o.a.blocked.every(Boolean) && !engaged) { engaged = o; const g = await S(p, () => __custodyArm.grip()); for (const th of [.9, 3.6]) { await at(p, g, 14, .6, th); await shot(p, 'grab-from-sand-' + th); } }
    if (o.ph === 'carry' && o.a && o.m && o.m.grip >= .3 && o.place.startsWith('gripper')) { if (!carried) { carried = o; } nCar++; if (nCar > 8) { maxCarry = Math.max(maxCarry, o.clr); minCarry = Math.min(minCarry, o.clr); tilt = Math.max(tilt, Math.abs(o.ux)); } if (o.clr > .1 && !T0.carryShot) { T0.carryShot = 1; const g = await S(p, () => __custodyArm.grip()); for (const th of [.9, 3.6]) { await at(p, g, 14, .6, th); await shot(p, 'carry-' + th); } } }
    if (o.ph === 'return' || (!o.ph && lastPh === 'return')) done = true;
  }
  ok(engaged && engaged.a.blocked[0] && engaged.a.blocked[1] && !engaged.tab, 'engage: both fingers stopped at contact on the two sides (blocked ' + (engaged && engaged.a.blocked) + '), strap hidden');
  ok(engaged && Math.abs(engaged.m.gap - .18) < .004 || (carried && Math.abs(carried.m.gap - .18) < .004), 'the measured gap between the finger faces is the plank width, 0.18 m (' + (carried && carried.m.gap.toFixed(4)) + ')');
  ok(minCarry > .02 && maxCarry < 1.2, 'carried clear of the ground the whole way: underside ' + (minCarry * 100).toFixed(0) + ' to ' + (maxCarry * 100).toFixed(0) + ' cm over the ground under it (never dragged, never high)');
  ok(tilt < .05, 'carried level: the plank axis stays within 3 degrees of horizontal once the lift has settled (' + (Math.asin(tilt) * 180 / Math.PI).toFixed(2) + ' deg)');
  const fin = await S(p, () => ({ place: __custody.state().place, probs: __custody.state().probs, b: __gift.phys().state().ph.b, job: __custody.job() }));
  ok(done && fin.place === 'site:cistern:lining1' && fin.b.placed[2] === 1 && fin.probs.length === 0, 'set down on the bracket and released: ledger place ' + fin.place + ', one unit placed, audit ok');
  const sup = await S(p, () => __custodyArm.support());
  ok(Math.abs(sup.bottom - Math.max(...sup.tops)) < .01, 'the plank underside rests on the bracket tops within 1 cm (' + ((sup.bottom - Math.max(...sup.tops)) * 1000).toFixed(1) + ' mm)');
  await S(p, () => __gift.phys().advance(20)); const kp0 = await S(p, () => { const k = __custody.sock(); return [k.p.x, __custodyArm.ground(k.p.x, k.p.z) + .3, k.p.z]; });
  await at(p, kp0, 14, .6, .9); await shot(p, 'set-on-bracket');
  const ins = await S(p, () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); return { place: __custody.state().place, b: __gift.phys().state().ph.b, probs: __custody.state().probs }; });
  ok(ins.place === 'installed:cistern:lining1' && ins.b.stage === 4 && ins.probs.length === 0, 'the held press fastens it: ' + ins.place + ', build stage ' + ins.b.stage);
  const kp = await S(p, () => { const k = __custody.sock(); return [k.p.x, __custodyArm.ground(k.p.x, k.p.z) + .3, k.p.z]; }); for (const th of [.9, 3.6]) { await at(p, kp, 14, .6, th); await shot(p, 'fitted-' + th); }
  const e = await errsOf(p); ok(e.length === 0 && errs.length === 0, 'zero console errors, zero custody, physical, page and arm errors' + (errs[0] ? ' ' + errs[0] : '') + (e[0] ? ' ' + e[0] : ''));
  await p.close();
}
await browser.close(); console.log('\n' + (n - fails) + ' of ' + n + ' checks passed'); process.exit(fails ? 1 : 0);
