/* THE GIFT, ONE PLANK WITH AN IDENTITY (gate G1): pictures (headless chromium, software GL: not a device).
   Run: NODE_PATH=$(npm root -g) CUSTODY_SHOTS=<folder> node games/living-islands/tests/custody-render.js [dev|clean]
   dev   = &custody=1&dev=1 (the ledger overlay beside the picture), clean = &custody=1 (what the owner sees). One run walks the whole chain and takes a picture at each step. */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
const OUT = process.env.CUSTODY_SHOTS || ROOT + '/shots/custody'; fs.mkdirSync(OUT, { recursive: true });
const mode = process.argv[2] || 'dev';
const { browser } = await launch();
const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(300000);
const qs = '?game=gift&q=low&device=desktop&giftsave=1&custody=1' + (mode === 'dev' ? '&dev=1' : '') + '&glide=0';
await p.goto('file://' + ROOT + '/islands_look.html' + qs);
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null);
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null); await p.waitForFunction(() => __li.campstart.rt().ready(), null).catch(() => { }); await p.waitForTimeout(2500);
const S = (f, a) => p.evaluate(f, a);
const view = (x, z, dist, phi, theta) => S(v => { __li.setView(v); __gift.focus(v.tx, v.tz, v.dist, v.theta, v.phi); }, { tx: x, tz: z, dist, phi, theta });
const freeze = () => S(() => __gift.speedUp(1e-3)), thaw = () => S(() => __gift.speedUp(1));   /* the page's physical clock stands still while the camera glides and the picture is taken */
const shot = async name => { await p.waitForTimeout(3500); await p.screenshot({ path: OUT + '/' + mode + '-' + name + '.png' }); console.log('shot', name); };
const plank = () => S(() => __custody.plankGeom().c);
const on = async (name, dist, phi, theta) => { await freeze(); const c = await plank(); await view(c[0], c[2], dist, phi, theta); await shot(name); await thaw(); };
const runTo = (phase, max) => S(([ph, mx]) => { let t = 0; const order = ['walk', 'unfold', 'align', 'engage', 'carry', 'dest', 'open', 'return']; while (t < mx) { const j = __custody.job(); if (j && (j.stuck || order.indexOf(j.phase) >= order.indexOf(ph))) break; __gift.phys().advance(.25); t += .25; } return t; }, [phase, max]);
/* 1 water */
await on('1-water', 16, .9, .8);
await S(() => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); __boat.teleport(f.x, f.z, 0, 'drive'); __gift.phys().advance(.6); __boat.advance(.5); __gift.phys().advance(.5); });
await freeze(); const b = await S(() => { const v = __boat.state().b; return [v.x, v.z]; }); await view(b[0], b[1], 16, .8, .8); await shot('2-tender'); await thaw();
await S(() => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); __boat.unload(); __gift.closeCard(); __gift.phys().advance(2.5); });
await on('3-dock', 14, .45, .9);
await S(() => { __custody.startCarryUp(true); __gift.phys().advance(14); }); await on('4-carry-up-the-beach', 14, .45, .9);
await S(() => { __gift.phys().advance(60); }); await on('5-yard-bench', 12, .45, .9);
/* 2 the arm */
await S(() => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; __gift.setRobots([true, false, false]); });
await runTo('unfold', 700); await S(() => __gift.phys().advance(1.2)); await on('6-arm-unfolding', 12, .45, .9);
await runTo('engage', 60); await on('7-aligned-pad-at-strap', 7, .4, .9);
await runTo('carry', 60); await S(() => __gift.phys().advance(.5)); await on('8-fingers-closed-lifted', 7, .4, .9);
await S(() => __gift.phys().advance(7)); await on('9-carrying', 14, .45, .9);
await runTo('open', 120); await on('10-at-the-cistern', 12, .45, .9);
await runTo('return', 60); await S(() => __gift.phys().advance(6)); await on('11-on-the-bracket', 8, .4, .9);
await S(() => { __gift.phys().startAct('site', true); __gift.phys().advance(3); }); await on('12-installed', 10, .45, .9);
/* 3 the cistern */
await S(() => { __gift.phys().startAct('site', true); __gift.phys().advance(3); }); const k = await S(() => { const q = __custody.sock(); return [q.p.x, q.p.z]; });
await freeze(); await view(k[0], k[1], 15, .45, .9); await shot('13-cistern-finished-dry'); await thaw();
await S(() => __gift.save()); const urlR = qs + '&weather=rain'; await p.goto('file://' + ROOT + '/islands_look.html' + urlR);
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null); await p.waitForFunction(() => window.__gift && window.__gift.spots(), null); await p.waitForFunction(() => __li.campstart.rt().ready(), null).catch(() => { }); await p.waitForTimeout(2500);
await S(() => { __custody.fillWater(11960); __gift.phys().advance(60); }); const k2 = await S(() => { const q = __custody.sock(); return [q.p.x, q.p.z]; }); await freeze(); await view(k2[0], k2[1], 15, .45, .9); await shot('14-cistern-full-overflowing');
await browser.close();
