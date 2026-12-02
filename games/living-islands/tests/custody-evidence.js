/* THE GIFT, ONE PLANK WITH AN IDENTITY (gate G1): evidence pictures of the grip, taken with a camera that follows the carrier's arm_tip (software GL: not a device).
   Run: NODE_PATH=$(npm root -g) CUSTODY_SHOTS=<folder> node games/living-islands/tests/custody-evidence.js [dev|clean]
   The page's own camera is left alone by hand-aiming the page's camera object (its position and lookAt are held while a shot is taken); the physical clock is frozen (speedUp) and the page's stepping handle (phys.advance) moves time. */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
const OUT = process.env.CUSTODY_SHOTS || ROOT + '/shots/custody'; fs.mkdirSync(OUT, { recursive: true });
const mode = process.argv[2] || 'dev';
const { browser } = await launch();
const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(300000);
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&q=low&device=desktop&giftsave=1&custody=1' + (mode === 'dev' ? '&dev=1' : '') + '&glide=0');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null);
await p.waitForFunction(() => window.__gift && window.__gift.spots(), null); await p.waitForFunction(() => __li.campstart.rt().ready(), null).catch(() => { }); await p.waitForTimeout(2500);
const S = (f, a) => p.evaluate(f, a);
await S(() => {   /* hold the page camera where the script puts it */
  const cam = __custody.camera(), pos = cam.position, set0 = pos.set.bind(pos), look0 = cam.lookAt.bind(cam);
  window.__bowCam = true; window.__hold = null; pos.set = (x, y, z) => { if (!window.__hold) set0(x, y, z); return pos; }; cam.lookAt = (...a) => { if (!window.__hold) look0(...a); };
  window.__aim = (px, py, pz, tx, ty, tz) => { window.__hold = true; cam.matrixAutoUpdate = false; cam.near = .15; cam.updateProjectionMatrix(); const m = new THREE.Matrix4().lookAt(new THREE.Vector3(px, py, pz), new THREE.Vector3(tx, ty, tz), new THREE.Vector3(0, 1, 0)); m.setPosition(px, py, pz); cam.matrix.copy(m); cam.matrixWorld.copy(m); cam.matrixWorldInverse.copy(m).invert(); cam.position.set0 = null; };   /* the camera's matrix is set by hand and its own update is switched off, so the page cannot move it */
  const d = document.getElementById('custody-dev'); if (d) { d.style.cssText += ';left:auto;right:8px;top:170px;width:250px;max-height:34vh;font-size:10px'; }
  __gift.speedUp(1e-3);
});
const shot = async name => { await S(() => { const d = document.getElementById('custody-dev'); if (d) d.style.cssText += ';left:auto;right:8px;top:170px;width:250px;max-height:34vh;font-size:10px'; }); await p.waitForTimeout(2200); if (process.env.EV_DEBUG) console.log(name, JSON.stringify(await S(() => { const cam = __custody.camera(), rg = __custody.rig(0), v = { x: rg.pad[0], y: rg.pad[1], z: rg.pad[2] }; const q = new cam.position.constructor(v.x, v.y, v.z).project(cam); return { near: cam.near, fov: cam.fov, ndc: [q.x, q.y, q.z], campos: cam.position.toArray(), pad: rg.pad }; }))); await p.screenshot({ path: OUT + '/p2e-' + name + '-' + mode + '.png' }); console.log('shot', name); };
/* the camera: low, to the side of the arm, looking at the pad (or at the plank) */
const follow = (dist, up, back, aimUp) => S(([d, u, b, au]) => { const rg = __custody.rig(0), pad = rg.pad, f = rg.fwd, sd = [f[2], 0, -f[0]], n = Math.hypot(sd[0], sd[2]) || 1; sd[0] /= n; sd[2] /= n;
  const cands = [1, -1].map(sg => { const x = pad[0] + sg * sd[0] * d - f[0] * b, z = pad[2] + sg * sd[2] * d - f[2] * b; return { x, z, g: __custody.ground(x, z) }; }).sort((a, c) => a.g - c.g), c = cands[0];   /* the lower side, so the camera is not behind a rise */
  __aim(c.x, Math.max(pad[1] + u, c.g + .35), c.z, pad[0] + f[0] * .3, pad[1] + au, pad[2] + f[2] * .3); }, [dist, up, back, aimUp]);
const atPlank = (dist, up) => S(([d, u]) => { const g = __custody.plankGeom(), k = __custody.sock(), c = g.c; __aim(c[0] + k.ro[0] * d, c[1] + u, c[2] + k.ro[1] * d, c[0], c[1], c[2]); }, [dist, up]);
const runTo = (phase, max) => S(([ph, mx]) => { let t = 0; const order = ['walk', 'unfold', 'align', 'engage', 'carry', 'dest', 'open', 'return']; while (t < mx) { const j = __custody.job(); if (j && (j.stuck || order.indexOf(j.phase) >= order.indexOf(ph))) break; __gift.phys().advance(.25); t += .25; } return t; }, [phase, max]);
const step = sec => S(s => { __gift.phys().advance(s); }, sec);
/* setup: the real chain to the bench, a cistern at the lining stage, robot 0 sent */
await S(() => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); __boat.teleport(f.x, f.z, 0, 'drive'); __gift.phys().advance(.6); });
await S(() => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); __boat.unload(); __gift.closeCard(); __gift.phys().advance(2); __custody.startCarryUp(true); __gift.phys().advance(60); });
await S(() => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; __gift.setRobots([true, false, false]); });
await runTo('unfold', 800); await runTo('engage', 60);
/* 1 the arm unfolded above the plank on the yard bench */
await follow(5.5, 2.4, 1.2, 0); await shot('1-arm-over-plank');
/* 2 the fingers closing on the strap */
await S(() => { const r = __li.campstart.rt().sim().robots[0]; let t = 0; while (t < 20 && !((r.grip || 0) > .3)) { __gift.phys().advance(.1); t += .1; } });
await follow(1.5, 1.2, .8, 0); await shot('2-fingers-closing-on-strap');
/* 3 carrying: four frames, the plank on the gripper moving with it */
await runTo('carry', 60); await step(1);
for (let k = 0; k < 4; k++) { await step(k ? 3 : .5); await follow(6.5, 2.0, 1.5, -.1); await shot('3-carrying-frame' + (k + 1)); }
/* 4 over the socket, lowered onto the bracket */
await runTo('dest', 120); await follow(6.5, 3.0, 1.2, -.1); await shot('4a-plank-over-the-socket');
await runTo('open', 60); await follow(5.5, 3.0, 1.2, -.1); await shot('4b-lowered-on-the-bracket');
/* 5 installed in the cistern frame */
await runTo('return', 60); await step(8); await S(() => { __gift.phys().startAct('site', true); __gift.phys().advance(3); });
await atPlank(3.4, 3.4); await shot('5-installed-in-the-cistern-frame');
await browser.close();
