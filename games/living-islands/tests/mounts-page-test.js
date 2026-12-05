/* MODULAR MOUNTS: the neck arm, the eye stalks, the camera head (mounts.js, head/mounts_model.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/mounts-page-test.js [only=1,2,3,4]      (slow: allow 15 minutes; one page test at a time)
   1 the plain level link, nothing fitted (?game=gift&level=1&q=low, 700x1000): ZERO added nodes, no pole, the roller's own head is on its own place, visible, its own size; version 1 is not fetched;
     parked in its bay the head is under the roof
   2 &fit=neck on the plain link: the neck arm is there, the ORIGINAL head node rides on its wrist, at the head's own place while folded; parked in its bay it is stowed, has no headroom, stays stowed
     when asked to look round, and its highest point is under the shed roof and no higher than the standard robot's
   3 the roller demo (&head=demo, 700x1000, low): standard first (zero added nodes), then the neck: look-down points the drawn face below the horizon out past the wheel, peer points at the piece,
     the drawn head is where the model says; under a roof it stays folded; the camera head takes the socket, its pupil moves while the box is still, it blinks; taking parts off puts the head back
   4 the crab demo (&head=demo&bot=crab, 1180x820, low): standard first, then two stalks that stand on the shell, come up, and look different ways; under a roof they stay down
   zero console errors in every part */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const NOISE = /GL Driver|GPU stall|ReadPixels/, f = v => (+v).toFixed(3);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
async function load(qs, size) {
  const c = await browser.newContext({ viewport: size || { width: 700, height: 1000 } });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__mounts && __li.campstart && __li.campstart.rt() && __li.campstart.rt().sim().robots.every((r, i) => __li.campstart.rt().node(i)), null, { timeout: 900000 });
  return { p, c, errs, reqs };
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);
const poles = p => p.evaluate(() => { let n = 0, sc = __li.campstart.rt().node(0); while (sc.parent) sc = sc.parent; sc.traverse(o => { if (/^roller_(neck|lens|head_own)/.test(o.name)) n++; }); return n; });
let STD = null;   /* the standard roller, measured in part 1 */

if (want(1)) {
  const { p, c, errs, reqs } = await load('?game=gift&level=1&q=low'); await frames(p, 3);
  const r = await p.evaluate(() => ({ rep: __mounts.report(), units: __mounts.units().length, fitted: __mounts.fitted(), park: __mounts.parked('roller'), errs: __mounts.errs(), v1: typeof window.__head })), R = r.rep.robots.roller;
  ok(r.rep.added === 0 && r.units === 0 && r.rep.tris === 0, '1 nothing fitted: zero added nodes, zero parts (' + r.rep.added + ' nodes)'); ok(await poles(p) === 0 && r.v1 === 'undefined' && !reqs.some(u => /\/head\.js/.test(u)), '1 no pole at all: version 1 is not fetched and nothing of it is in the scene');
  ok(R && R.head && R.headVisible && R.headParent === 'collector_1' && R.headMeshes === 4, '1 the roller\'s own head is on the robot, visible, all four of its meshes (parent ' + (R && R.headParent) + ')'); ok(R && Math.abs(R.headScale - 1.091) < .002 && Math.abs(R.headLocal[1] - .885 * .93) < .01, '1 its own size and its own place (scale ' + (R && R.headScale) + ', height ' + (R && f(R.headLocal[1])) + ' in the robot\'s units)');
  ok(r.park && r.park.state === 'bay' && r.park.roofY !== null && r.park.top < r.park.roofY - .2, '1 parked in its bay the head is under the roof (top ' + (r.park && f(r.park.top)) + ' m, roof ' + (r.park && r.park.roofY !== null ? f(r.park.roofY) : '?') + ' m)');
  STD = { headLocal: R.headLocal, top: r.park.top, base: r.park.base };
  ok(r.errs.length === 0 && errs.length === 0, '1 zero console errors ' + errs.concat(r.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(2)) {
  const { p, c, errs } = await load('?game=gift&level=1&q=low&fit=neck'); await p.waitForFunction(() => __mounts.ready() && __mounts.units().length > 0, null, { timeout: 900000 }); await frames(p, 3);
  const g = () => p.evaluate(() => ({ rep: __mounts.report(), u: __mounts.units()[0], park: __mounts.parked('roller'), fitted: __mounts.fitted(), errs: __mounts.errs(), notes: __mounts.notes() }));
  const r = await g(), R = r.rep.robots.roller, u = r.u;
  ok(r.rep.added >= 10 && u && u.type === 'neck' && u.inScene && u.visible && r.fitted.roller.length === 1 && r.fitted.roller[0].part === 'neck_arm', '2 fit=neck: the neck arm is fitted on the head socket and drawn (' + r.rep.added + ' nodes, ' + r.rep.tris + ' triangles)'); ok(r.rep.tris > 150 && r.rep.tris <= 600, '2 it is cheap: ' + r.rep.tris + ' triangles (limit 600)');
  ok(u.headOnWrist && R.headParent === 'mount_neck_turn' && R.headVisible && R.headUnderRobot && R.headMeshes === 4 && Math.abs(R.headScale - 1.091) < .002, '2 the ORIGINAL head node rides on the wrist: visible, all four meshes, its own size');
  { /* taken off and put back in one go (no frame between, so the camp's own animation cannot move anything): the head's place with the arm folded against its place without */
    const q = await p.evaluate(() => { __mounts.unfit('roller', 'head'); const a = __mounts.report().robots.roller; const added = __mounts.report().added; __mounts.fit('roller', 'head', 'neck_arm'); const b = __mounts.report().robots.roller; return { a, b, added }; });
    ok(q.added === 0 && q.a.headParent === 'collector_1', '2 taken off, nothing is left behind and the head is back on the robot'); ok(len(sub(q.a.headLocal, q.b.headLocal)) < .01, '2 folded, the head is on the standard head\'s own place (off by ' + f(len(sub(q.a.headLocal, q.b.headLocal))) + ' of the robot\'s units)'); }
  ok(r.notes.length === 0, '2 the post was found and the arm stands in its collar ' + JSON.stringify(r.notes));
  ok(u.stowed && u.room === false && r.park.state === 'bay', '2 parked in its bay: no headroom, stowed'); ok(r.park.roofY !== null && r.park.top < r.park.roofY - .2, '2 its highest point is under the shed roof (' + f(r.park.top) + ' m, roof ' + (r.park.roofY !== null ? f(r.park.roofY) : '?') + ' m)');
  if (STD) ok(r.park.top - r.park.base <= STD.top - STD.base + .03, '2 and no higher than the standard robot\'s head (' + f(r.park.top - r.park.base) + ' m against ' + f(STD.top - STD.base) + ' m)');
  /* asked to look round and to peer while parked: it must stay folded; the head may turn */
  let top = -9, stow = true, turned = 0; for (const what of ['scan', 'peer', 'floor', 'refused']) { await p.evaluate(w => { const B = __mounts.body('roller'); __mounts.tell('roller', w, { x: B.x + 3, y: B.y, z: B.z + 1 }); }, what); for (let i = 0; i < 4; i++) { await frames(p, 2); const s = await g(); top = Math.max(top, s.park.top); if (!s.u.stowed) stow = false; turned = Math.max(turned, Math.abs(s.u.joints.turn)); } }
  ok(stow && top < r.park.roofY - .2 && top <= r.park.top + .06, '2 asked to scan, peer, look down and puzzle while parked, it stays stowed and under the roof (highest ' + f(top) + ' m)'); ok(turned > .15, '2 but its head does turn to look (' + f(turned) + ' rad)');
  const e = await g(); ok(e.errs.length === 0 && errs.length === 0, '2 zero console errors ' + errs.concat(e.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(3)) {
  const { p, c, errs } = await load('?game=gift&level=1&q=low&head=demo'); await p.waitForFunction(() => __mounts.ready() && __mounts.steps().length > 0, null, { timeout: 900000 });
  const hold = (i, s, pre, ps) => p.evaluate(([i2, s2, pre2, ps2]) => { if (pre2 !== null) { __mounts.demoHold(pre2); __mounts.advance(ps2); __mounts.demoStep(i2); } else __mounts.demoHold(i2); __mounts.advance(s2); return { rep: __mounts.report(), units: __mounts.units(), body: __mounts.body('roller'), cap: __mounts.caption(), fitted: __mounts.fitted() }; }, [i, s, pre === undefined ? null : pre, ps || 0]);
  const steps = await p.evaluate(() => __mounts.steps()); ok(steps.length >= 14 && /Standard/.test(steps[0]) && steps.some(s => /floor/.test(s)) && steps.some(s => /camera head/i.test(s)) && steps.some(s => /roof/.test(s)), '3 the demo has ' + steps.length + ' steps: standard, the neck arm\'s acts with the look down at the floor, under a roof, the camera head');
  const hud = await p.evaluate(() => { const vis = id => { const e = document.getElementById(id); if (!e) return false; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 2 && r.height > 2; }; return { strip: vis('gd-strip'), hint: vis('gd-hint'), left: vis('gd-left'), cap: vis('head-cap') }; }); ok(!hud.strip && !hud.hint && !hud.left && hud.cap, '3 the level HUD is hidden and the caption line shows');
  const s0 = await hold(0, .5), R0 = s0.rep.robots.roller; ok(s0.rep.added === 0 && s0.units.length === 0 && R0.headParent === 'collector_1' && R0.headVisible, '3 first the standard roller: zero added nodes, its own head on its own place');
  const s1 = await hold(1, 2), u1 = s1.units[0], R1 = s1.rep.robots.roller; ok(u1 && u1.type === 'neck' && u1.headOnWrist && u1.stowed && R1.headVisible && len(sub(R1.headLocal, R0.headLocal)) < .02, '3 then the neck arm: the original head rides the wrist, folded on the head\'s own place (off by ' + f(len(sub(R1.headLocal, R0.headLocal))) + ')');
  /* look down at the floor */
  const s5 = await hold(5, 2.2), u5 = s5.units[0], B = s5.body, fwd = [Math.sin(B.yaw), 0, Math.cos(B.yaw)], out = dot(sub(u5.head, [B.x, B.y, B.z]), fwd) / B.k;
  ok(u5.mood === 'floor' && u5.face[1] < -.85, '3 look down: the DRAWN face points below the horizon (its y is ' + f(u5.face[1]) + '; -1 is straight down)'); ok(u5.gaze.pitch < -1.0 && dot(u5.face, fwd) > -.2, '3 look down: the model agrees (pitch ' + f(u5.gaze.pitch) + ' rad) and it is the floor AHEAD it looks at');
  ok(out > .66, '3 look down: the head is craned out past the wheel\'s front (' + f(out) + ' ahead of the robot\'s middle; the wheel\'s front is at 0.65)'); ok(len(sub(u5.head, [u5.modelHead.x, u5.modelHead.y, u5.modelHead.z])) < .05, '3 the drawn head is where the model says (off by ' + f(len(sub(u5.head, [u5.modelHead.x, u5.modelHead.y, u5.modelHead.z]))) + ' m)');
  ok(!u5.stowed && u5.joints.ext > .7 && u5.joints.lean > .5, '3 look down: the arm is out: leaned forward, telescope out (lean ' + f(u5.joints.lean) + ', ext ' + f(u5.joints.ext) + ')');
  const s3 = await hold(3, 3), u3 = s3.units[0], d3 = sub(u3.target, u3.head); ok(u3.mood === 'peer' && dot(u3.face, d3) / len(d3) > .97, '3 peer: the drawn face points at the piece (cosine ' + f(dot(u3.face, d3) / len(d3)) + ')');
  const s2 = await hold(2, .9), u2 = s2.units[0]; ok(u2.mood === 'scan' && !u2.stowed && u2.head[1] > u1.head[1] + .15 * B.k, '3 scan: it unfolds and stands tall (head ' + f(u2.head[1] - u1.head[1]) + ' m higher than folded)');
  const s10 = await hold(10, 1.5), u10 = s10.units[0]; ok(u10.room === false && u10.stowed && Math.abs(u10.head[1] - u1.head[1]) < .05 * B.k, '3 under a roof: asked to look round, it stays folded (' + s10.cap.slice(0, 40) + '...)');
  /* the camera head */
  const s11 = await hold(11, .3), cu = s11.units[0], Rc = s11.rep.robots.roller; ok(s11.units.length === 1 && cu.type === 'camera' && cu.ownHeadVisible === false && !Rc.headVisible && s11.fitted.roller[0].part === 'camera_head', '3 the camera head takes the same socket: the neck is off, the robot\'s own head is taken off while it is on'); ok(cu.stowed, '3 the camera head starts stowed: pole down');
  const px = [], py = [], hh = []; let blinks = 0; for (let i = 0; i < 40; i++) { const q = await p.evaluate(() => { __mounts.advance(.15); const u = __mounts.units()[0]; return { p: u.pupil, h: u.joints.h, yaw: u.joints.yaw, blinks: u.blinks }; }); px.push(q.p[0]); py.push(q.p[1]); hh.push(Math.abs(q.h) + Math.abs(q.yaw)); blinks = q.blinks; }
  ok(Math.max(...px) - Math.min(...px) > .012 && Math.max(...py) - Math.min(...py) > .005, '3 its pupil moves about in the lens (' + f(Math.max(...px) - Math.min(...px)) + ' across, ' + f(Math.max(...py) - Math.min(...py)) + ' up and down, of a 0.062 lens)'); ok(Math.max(...hh) < 1e-6, '3 while the pole and the box are still: the eye is independent of them'); ok(blinks >= 1, '3 it blinks (' + blinks + ' in 6 s)');
  const s13 = await hold(13, 1.5, 11, 1), c13 = s13.units[0], dc = sub(c13.target, c13.head); ok(c13.mood === 'peer' && !c13.stowed && dot(c13.face, dc) / len(dc) > .95, '3 camera head peer: the pole comes up and the box faces the piece (cosine ' + f(dot(c13.face, dc) / len(dc)) + ')');
  const sb = await hold(0, .3), Rb = sb.rep.robots.roller; ok(sb.rep.added === 0 && Rb.headVisible && Rb.headParent === 'collector_1' && len(sub(Rb.headLocal, R0.headLocal)) < 1e-6, '3 parts taken off: zero added nodes again, the head back on its own place, exactly');
  /* let it run by itself for a few steps */
  await p.evaluate(() => { __mounts.demoRun(); }); const st0 = await p.evaluate(() => __mounts.step()); await p.waitForFunction(a => __mounts.step() !== a, st0, { timeout: 900000 }); ok(true, '3 left to run, the demo moves on by itself');
  const e = await p.evaluate(() => __mounts.errs()); ok(e.length === 0 && errs.length === 0, '3 zero console errors ' + errs.concat(e).slice(0, 2).join(' | ')); await c.close();
}
if (want(4)) {
  const { p, c, errs } = await load('?game=gift&level=1&q=low&head=demo&bot=crab', { width: 1180, height: 820 }); await p.waitForFunction(() => __mounts.ready() && __mounts.steps().length > 0, null, { timeout: 900000 });
  const hold = (i, s) => p.evaluate(([i2, s2]) => { __mounts.demoHold(i2); __mounts.advance(s2); return { rep: __mounts.report(), units: __mounts.units(), body: __mounts.body('crab'), notes: __mounts.notes(), fitted: __mounts.fitted() }; }, [i, s]);
  const s0 = await hold(0, .5); ok(s0.rep.added === 0 && s0.units.length === 0 && s0.rep.robots.crab && s0.rep.robots.crab.head && s0.rep.robots.crab.headVisible, '4 first the standard crab: zero added nodes, its own head' + (s0.body.own ? ' (low tier: the crab\'s own model stood there by the demo)' : ' (the crew\'s crab)'));
  const s1 = await hold(1, 1), U = s1.units; ok(U.length === 2 && U.every(u => u.type === 'stalk' && u.inScene && u.visible && u.stowed) && U[0].side === -U[1].side && s1.fitted.crab.length === 2, '4 fit: two eye stalks, one on each shell socket, down');
  ok(s1.rep.added >= 10 && s1.rep.tris <= 900, '4 they are cheap: ' + s1.rep.tris + ' triangles'); const k = s1.body.k, apart = len(sub(U[0].base, U[1].base)); ok(apart > .3 * k && apart < .5 * k && Math.abs(U[0].base[1] - U[1].base[1]) < .05 * k && U[0].base[1] - s1.body.y > .4 * k, '4 the sockets stand on the shell, a mirrored pair (' + f(apart / k) + ' apart, ' + f((U[0].base[1] - s1.body.y) / k) + ' up, in the crab\'s units)');
  ok(s1.rep.robots.crab.headVisible, '4 the crab keeps its own head and eyes with the stalks fitted');
  const s2 = await hold(2, 2.5); ok(s2.units.every(u => !u.stowed && u.eye[1] - u.base[1] > .2 * k), '4 they pop up (' + s2.units.map(u => f((u.eye[1] - u.base[1]) / k)).join(', ') + ' over their sockets)'); ok(s2.units.every(u => len(sub(u.eye, [u.modelEye.x, u.modelEye.y, u.modelEye.z])) < .06 * k), '4 the drawn eyes are where the model says (off by ' + s2.units.map(u => f(len(sub(u.eye, [u.modelEye.x, u.modelEye.y, u.modelEye.z])))).join(', ') + ' m)');
  const s3 = await hold(3, .9), a = s3.units[0], b = s3.units[1]; ok(Math.abs(a.joints.sw - b.joints.sw) > 1.2 && dot(a.face, b.face) < .5, '4 scan: the two stalks look different ways (swivels ' + f(a.joints.sw) + ' and ' + f(b.joints.sw) + ', drawn faces\' cosine ' + f(dot(a.face, b.face)) + ')');
  const s3b = await hold(3, .25); ok(Math.abs(s3b.units[0].joints.ext - s3b.units[1].joints.ext) > .05, '4 and they do not rise in step (' + s3b.units.map(u => f(u.joints.ext)).join(', ') + ' after 0.25 s)');
  const s4 = await hold(4, 3); ok(s4.units.every(u => { const d = sub(u.target, u.eye); return dot(u.face, d) / len(d) > .97; }), '4 peer: both drawn eyes point at the piece');
  const s9 = await hold(9, 1.2); ok(s9.units.every(u => u.room === false && u.stowed && u.joints.ext < 1e-6) && Math.abs(s9.units[0].joints.sw - s9.units[1].joints.sw) > .5, '4 under a roof: asked to look round they stay down; the eyes still turn in their sockets');
  const sb = await hold(0, .3); ok(sb.rep.added === 0, '4 taken off: zero added nodes again');
  const e = await p.evaluate(() => __mounts.errs()); ok(e.length === 0 && errs.length === 0, '4 zero console errors ' + errs.concat(e).slice(0, 2).join(' | ')); await c.close();
}
await browser.close();
console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ')'); process.exit(fails ? 1 : 0);
