/* MODULAR MOUNTS: the neck arm, the eye stalks, the camera head (mounts.js, head/mounts_model.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/mounts-page-test.js [only=1,2,3,4,5,6,7,8] [shot=<png> with 7]      (slow: allow 15 minutes; one page test at a time)
   1 the plain level link, nothing fitted (?game=gift&level=1&q=low, 700x1000): ZERO added nodes, no pole, the roller's own head is on its own place, visible, its own size; version 1 is not fetched;
     parked in its bay the head is under the roof
   2 &fit=neck on the plain link: the neck arm is there, the ORIGINAL head node rides on its wrist, at the head's own place while folded; parked in its bay it is stowed, has no headroom, stays stowed
     when asked to look round, and its highest point is under the shed roof and no higher than the standard robot's
   3 the roller demo (&head=demo, 700x1000, low): standard first (zero added nodes), then the neck: look-down points the drawn face below the horizon out past the wheel, peer points at the piece,
     the drawn head is where the model says; under a roof it stays folded; the camera head takes the socket, its pupil moves while the box is still, it blinks; taking parts off puts the head back
   4 the crab demo (&head=demo&bot=crab, 1180x820, low): standard first; then, for round eyes and again for slot eyes: two stalks on one base within a few cm of the old head's place, the crab's own
     head node hidden while they are fitted, folded flat inside the outline, up at about 45 degrees from vertical (a V), looking different ways; under a roof they stay folded and nothing rises;
     one stalk off keeps the head hidden, both off puts the original head back exactly
   5 the plain link with &fit=stalks&eyes=slot (low tier: no crab in the crew, so nothing is added; the roller is untouched)
   7 a forced quality change (the scene is rebuilt; 698x890, default quality): the crab demo at standard, with round stalks up, during slot eyes, both directions, then on to the last step;
     the plain game with fit=stalks down to low and back; the roller head demo through one change
   8 the same pace at 1/120, 1/60, 1/10 and 1/2 s a frame
   6 the high tier (&q=high&fit=stalks&eyes=slot): the crew's own crab, parked in its bay: head hidden, stalks folded, nothing above the shed roof whatever is asked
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
  const hold = (i, s) => p.evaluate(([i2, s2]) => { __mounts.demoHold(i2); __mounts.advance(s2); return { rep: __mounts.report(), units: __mounts.units(), body: __mounts.body('crab'), notes: __mounts.notes(), fitted: __mounts.fitted(), cap: __mounts.caption() }; }, [i, s]);
  const deg = a => a * 180 / Math.PI, O = await p.evaluate(() => ({ o: __mounts.MD.OUTLINE.crab, r: __mounts.MD.PARTS.eye_stalk.geo.EYE_R, eyes: __mounts.eyes }));
  const steps = await p.evaluate(() => __mounts.steps()); ok(steps.length === 17 && /round eyes/.test(steps[1]) && /slot eyes/.test(steps[11]) && steps.slice(12).every(t => /^Slot eyes/.test(t)) && O.eyes === 'round', '4 the crab demo has ' + steps.length + ' steps: standard, the stalks with round eyes first, then with slot eyes');
  const s0 = await hold(0, .5), C0 = s0.rep.robots.crab; ok(s0.rep.added === 0 && s0.units.length === 0 && C0 && C0.head && C0.headVisible && C0.headMeshes >= 3 && C0.headMeshesShown === C0.headMeshes && C0.eyes.own, '4 first the standard crab: zero added nodes, its own head on show, all ' + (C0 && C0.headMeshes) + ' of its meshes' + (s0.body.own ? ' (low tier: the crab\'s own model stood there by the demo)' : ' (the crew\'s crab)'));
  const k = s0.body.k, lat = (u, B) => ((u.eye[0] - B.x) * Math.cos(B.yaw) - (u.eye[2] - B.z) * Math.sin(B.yaw)) / B.k, headTop = C0.headBox[1][1];
  for (const [st, a] of [['round', 0], ['slot', 10]]) {
    const s1 = await hold(1 + a, 1), U = s1.units, C1 = s1.rep.robots.crab; ok(U.length === 2 && U.every(u => u.type === 'stalk' && u.inScene && u.visible && u.stowed && u.style === st) && U[0].side === -U[1].side && s1.fitted.crab.length === 2 && s1.fitted.crab.every(x => x.part === 'eye_stalk' && x.style === st), '4 ' + st + ': two eye stalks fitted (part eye_stalk, style ' + st + '), one on each head mount, folded down');
    ok(st === 'slot' ? U.every(u => u.slots && !u.ball) : U.every(u => u.ball && !u.slots), '4 ' + st + ': the drawn eyes are the ' + (st === 'slot' ? 'dark ball with bright slots' : 'round white eyeball') + ', not the other kind');
    ok(C1.head && !C1.headVisible && C1.headFlag === false && C1.headMeshesShown === 0 && !C1.eyes.own && C1.eyes.parts === 2, '4 ' + st + ': with the stalks fitted the crab\'s own head node is hidden (0 of its ' + C1.headMeshes + ' meshes on show) and its own eyes are not counted: 2 stalk eyes only');
    ok(s1.rep.added >= 10 && s1.rep.tris <= 1100, '4 ' + st + ': they are cheap: ' + s1.rep.tris + ' triangles');
    { const mid = [0, 1, 2].map(i => (U[0].base[i] + U[1].base[i]) / 2), d = len(sub(mid, C0.headWorld)), apart = len(sub(U[0].base, U[1].base)), bx = C0.headBox, inside = [0, 1, 2].every(i => mid[i] > bx[0][i] - .02 * k && mid[i] < bx[1][i] + .02 * k);
      ok(d < .06 * k && inside, '4 ' + st + ': the stalk base is where the head was: ' + f(d * 100) + ' cm from the old head node\'s place (limit ' + f(.06 * k * 100) + ' cm) and inside the space the old head filled'); ok(apart < .09 * k && Math.abs(U[0].base[1] - U[1].base[1]) < .01 * k, '4 ' + st + ': the two hinges are one common base (' + f(apart * 100) + ' cm apart, level)'); }
    ok(U.every(u => Math.abs(lat(u, s1.body)) + O.r <= O.o.halfWidth && Math.abs(u.axis[1]) < .05 && u.axisOut * u.side > .95), '4 ' + st + ': folded down each lies flat, sideways to its own side, inside the body\'s outline (eyes\' far edges ' + U.map(u => f(Math.abs(lat(u, s1.body)) + O.r)).join(', ') + ' of a half width of ' + O.o.halfWidth + ')');
    ok(U.every(u => u.top <= headTop + .001), '4 ' + st + ': folded down nothing stands higher than the old head did (' + U.map(u => f(u.top - s1.body.y)).join(', ') + ' m against ' + f(headTop - s1.body.y) + ' m)');
    const s2 = await hold(2 + a, 2.5), V2 = s2.units; ok(V2.every(u => !u.stowed && u.eye[1] - u.base[1] > .2 * k), '4 ' + st + ': they pop up (' + V2.map(u => f((u.eye[1] - u.base[1]) / k)).join(', ') + ' over the base)');
    { const ang = V2.map(u => deg(Math.acos(u.axis[1]))), vee = deg(Math.acos(dot(V2[0].axis, V2[1].axis))); ok(ang.every(x => Math.abs(x - 45) < 4) && V2.every(u => u.axisOut * u.side > .6 && Math.abs(u.axisFwd) < .05), '4 ' + st + ': up, each DRAWN stalk leans ' + ang.map(f).join(' and ') + ' degrees from vertical, outward to its own side, not fore or aft'); ok(Math.abs(vee - 90) < 8 && len(sub(V2[0].eye, V2[1].eye)) > .4 * k, '4 ' + st + ': a V from the front: ' + f(vee) + ' degrees between them, eyes ' + f(len(sub(V2[0].eye, V2[1].eye)) / k) + ' apart from hinges ' + f(len(sub(V2[0].base, V2[1].base)) / k) + ' apart'); }
    ok(V2.every(u => len(sub(u.eye, [u.modelEye.x, u.modelEye.y, u.modelEye.z])) < .03 * k), '4 ' + st + ': the drawn eyes are where the model says (off by ' + V2.map(u => f(len(sub(u.eye, [u.modelEye.x, u.modelEye.y, u.modelEye.z])))).join(', ') + ' m)');
    ok(!s2.rep.robots.crab.headVisible, '4 ' + st + ': the old head stays off while they are up');
    const s3 = await hold(3 + a, .9), x = s3.units[0], y = s3.units[1]; ok(Math.abs(x.joints.sw - y.joints.sw) > 1.2 && dot(x.face, y.face) < .5, '4 ' + st + ': scan: the two eyes look different ways, each on its own swivel (' + f(x.joints.sw) + ' and ' + f(y.joints.sw) + ', drawn faces\' cosine ' + f(dot(x.face, y.face)) + ')');
    if (!a) { const s3b = await hold(3, .25); ok(Math.abs(s3b.units[0].joints.ext - s3b.units[1].joints.ext) > .02 || Math.abs(s3b.units[0].joints.splay - s3b.units[1].joints.splay) > .05, '4 and they do not rise in step (splay ' + s3b.units.map(u => f(u.joints.splay)).join(', ') + ' after 0.25 s)'); }
    const s4 = await hold(4 + a, 3); ok(s4.units.every(u => { const d = sub(u.target, u.eye); return dot(u.face, d) / len(d) > .97; }), '4 ' + st + ': peer: both drawn eyes point at the piece, whatever the stalks\' lean');
    const s9 = await hold(a ? 16 : 9, 1.2), W = s9.units; ok(W.every(u => u.room === false && u.stowed && u.joints.ext < 1e-6 && Math.abs(u.joints.splay - Math.PI / 2) < 1e-6) && Math.abs(W[0].joints.sw - W[1].joints.sw) > .5, '4 ' + st + ': under a roof, asked to look round, they stay folded down; the eyes still turn where they lie');
    ok(W.every((u, i) => u.top <= U[i].top + .012 * k && u.top <= headTop + .001), '4 ' + st + ': under a roof nothing rises: no higher than folded (but for the turned eye\'s own corner, 1.2 cm at most), and no higher than the standard crab\'s own head (' + W.map(u => f(u.top - s9.body.y)).join(', ') + ' m against ' + f(headTop - s9.body.y) + ' m)');
  }
  { /* one stalk off: the head stays off. Both off: it is back */
    await hold(1, .5); const q = await p.evaluate(() => { const a = __mounts.unfit('crab', 'head_l'), one = __mounts.report().robots.crab, b = __mounts.unfit('crab', 'head_r'), none = __mounts.report(); return { a, b, one, none }; });
    ok(q.a.ok && !q.one.headVisible && q.one.eyes.parts === 1, '4 one stalk taken off, one still on: the head stays hidden'); ok(q.b.ok && q.none.robots.crab.headVisible && q.none.added === 0, '4 the second taken off: the head is on show again and nothing is left behind'); }
  const sb = await hold(0, .3), Cb = sb.rep.robots.crab; ok(sb.rep.added === 0, '4 taken off: zero added nodes again');
  ok(Cb.headVisible && Cb.headFlag === true && Cb.headMeshesShown === C0.headMeshes && Cb.eyes.own && len(sub(Cb.headLocal, C0.headLocal)) === 0 && Cb.headQuat.every((v, i) => v === C0.headQuat[i]) && Cb.headScale === C0.headScale && len(sub(Cb.headWorld, C0.headWorld)) < 1e-9 && Cb.headParent === C0.headParent, '4 taken off: the original head is back exactly: same node, same place, turn and size, every mesh on show');
  const e = await p.evaluate(() => __mounts.errs()); ok(e.length === 0 && errs.length === 0, '4 zero console errors ' + errs.concat(e).slice(0, 2).join(' | ')); await c.close();
}
if (want(5)) {
  /* the flags on the plain level link. On the low tier the crew has no crab, so nothing is fitted and nothing is added; the roller is untouched by a stalk flag */
  const { p, c, errs } = await load('?game=gift&level=1&q=low&fit=stalks&eyes=slot'); await frames(p, 4);
  const r = await p.evaluate(() => ({ rep: __mounts.report(), units: __mounts.units(), flag: __mounts.flag, eyes: __mounts.eyes, errs: __mounts.errs(), kinds: __li.campstart.rt().sim().robots.map(x => x.kind) })), hasCrab = r.kinds.indexOf('crab') >= 0;
  ok(r.eyes === 'slot' && r.flag.length === 2 && r.flag.every(x => x.kind === 'crab' && x.part === 'eye_stalk' && x.style === 'slot'), '5 fit=stalks&eyes=slot: the flag asks for two slot eyed stalks on the crab');
  if (hasCrab) { const C = r.rep.robots.crab; ok(r.units.length === 2 && r.units.every(u => u.style === 'slot' && u.slots) && C && !C.headVisible, '5 the crew\'s crab has them, slot eyed, and its own head is off'); }
  else ok(r.units.length === 0 && r.rep.added === 0, '5 this tier\'s crew has no crab (' + r.kinds.join(', ') + '): nothing is fitted, zero added nodes');
  ok(r.rep.robots.roller && r.rep.robots.roller.headVisible && r.rep.robots.roller.headParent === 'collector_1', '5 the roller keeps its own head: the stalk flag does not touch it');
  ok(r.errs.length === 0 && errs.length === 0, '5 zero console errors ' + errs.concat(r.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(6)) {
  /* the high tier: the crab IS in the crew and parks in its own bay under the solar roof. Slow on software GL (allow 10 minutes for this part alone) */
  const { p, c, errs } = await load('?game=gift&level=1&q=high&fit=stalks&eyes=slot'); await p.waitForFunction(() => __mounts.ready() && __mounts.units().length > 1, null, { timeout: 900000 }); await frames(p, 3);
  const g = () => p.evaluate(() => ({ rep: __mounts.report(), units: __mounts.units(), park: __mounts.parked('crab'), fitted: __mounts.fitted(), errs: __mounts.errs() }));
  const r = await g(), C = r.rep.robots.crab, U = r.units;
  ok(U.length === 2 && U.every(u => u.robot === 'crab' && u.type === 'stalk' && u.style === 'slot' && u.slots && u.inScene && u.visible) && r.fitted.crab.every(x => x.style === 'slot'), '6 high tier, fit=stalks&eyes=slot: the crew\'s own crab has two slot eyed stalks');
  ok(C && C.head && !C.headVisible && C.headUnderRobot, '6 its own head node is hidden while they are fitted'); ok(r.rep.robots.roller.headVisible, '6 the roller beside it keeps its head');
  ok(r.park && r.park.state === 'bay' && U.every(u => u.room === false && u.stowed), '6 parked in its bay: no headroom, both folded down'); ok(r.park.roofY !== null && r.park.top < r.park.roofY - .2, '6 nothing fitted is above the roof: highest point ' + f(r.park.top) + ' m, roof ' + (r.park.roofY !== null ? f(r.park.roofY) : '?') + ' m');
  let top = -9, stow = true, turned = 0, ext = 0; for (const what of ['scan', 'peer', 'refused', 'pop']) { await p.evaluate(w => { const B = __mounts.body('crab'); __mounts.tell('crab', w, { x: B.x + 3, y: B.y, z: B.z + 1 }); }, what); for (let i = 0; i < 3; i++) { await frames(p, 2); const s = await g(); top = Math.max(top, s.park.top); for (const u of s.units) { if (!u.stowed) stow = false; turned = Math.max(turned, Math.abs(u.joints.sw)); ext = Math.max(ext, u.joints.ext); } } }
  ok(stow && ext < 1e-6 && top < r.park.roofY - .2 && top <= r.park.top + .03, '6 asked to scan, peer, puzzle and pop while parked, they stay folded and under the roof (highest ' + f(top) + ' m)'); ok(turned > .15, '6 but the eyes do turn where they lie (' + f(turned) + ' rad)');
  { const q = await p.evaluate(() => { __mounts.unfit('crab', 'head_l'); __mounts.unfit('crab', 'head_r'); const a = __mounts.report(); __mounts.fit('crab', 'head_l', 'eye_stalk', 'slot'); __mounts.fit('crab', 'head_r', 'eye_stalk', 'slot'); return a; }); ok(q.added === 0 && q.robots.crab.headVisible && len(sub(q.robots.crab.headLocal, C.headLocal)) < 1e-9, '6 taken off: nothing left behind, the crew crab\'s own head back on show at its own place'); }
  const e = await g(); ok(e.errs.length === 0 && errs.length === 0, '6 zero console errors ' + errs.concat(e.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(7)) {
  /* THE SCENE IS REBUILT when the quality tier changes (on a slow device the page does it by itself a few seconds in): every robot gets a new node and the crew changes. iPad portrait size, default quality (high). */
  const ipad = { width: 698, height: 890 }, crew = p => p.evaluate(() => __li.campstart.rt().sim().robots.some(r => r.kind === 'crab'));
  const state = (p, kind) => p.evaluate(k => ({ step: __mounts.step(), cap: __mounts.caption(), steps: __mounts.steps(), units: __mounts.units(), rep: __mounts.report(), on: __mounts.onScreen(k), fitted: __mounts.fitted(), pend: __mounts.pending(), errs: __mounts.errs(), takeovers: __mounts.takeovers() }), kind);
  const change = async (p, q, kind) => { const t0 = await p.evaluate(() => __mounts.takeovers()); await p.evaluate(q2 => __li.setQuality(q2), q); await p.waitForFunction(([t, k]) => __li.ready && __li.campstart && __li.campstart.rt() && __mounts.takeovers() > t && __mounts.onScreen(k).inScene, [t0, kind], { timeout: 900000 }); await frames(p, 4); };
  const toStep = async (p, i, into) => { for (let n = 0; n < 400 && await p.evaluate(() => __mounts.step()) !== i; n++) await p.evaluate(() => __mounts.tickBy(.5, 1 / 30)); await p.evaluate(s2 => __mounts.tickBy(s2, 1 / 30), into || 0); return p.evaluate(() => __mounts.step()); };
  { const { p, c, errs } = await load('?game=gift&level=1&head=demo&bot=crab', ipad); await p.waitForFunction(() => __mounts.ready() && __mounts.steps().length > 0 && __mounts.onScreen('crab').inScene, null, { timeout: 900000 });
    await p.evaluate(() => { __mounts.demoHold(0); __mounts.demoRun(); __mounts.manual(true); }); const hi = await crew(p), a0 = await state(p, 'crab');
    ok(hi && !a0.on.own && a0.units.length === 0 && a0.rep.robots.crab.headVisible, '7 the crab demo at default quality (high tier): the crew\'s own crab is the star, standard, its head on show');
    /* 1: at "standard", high to low */
    await change(p, 'low', 'crab'); const a1 = await state(p, 'crab');
    ok(!(await crew(p)) && a1.on.own && a1.on.ok, '7 forced to low at "standard": the crew has no crab now, the demo stands its display crab on the new scene, on screen (' + f(a1.on.x) + ', ' + f(a1.on.y) + ')'); ok(a1.units.length === 0 && a1.rep.added === 0 && a1.rep.robots.crab.headVisible && a1.cap === a1.steps[a1.step], '7 still standard: nothing fitted, head on show, the caption is the step\'s (' + a1.step + ')');
    /* 2: stalks up (round), low to high */
    const s2 = await toStep(p, 2, 1.5), b0 = await state(p, 'crab'); ok(s2 === 2 && b0.units.length === 2 && b0.units.every(u => !u.stowed && u.style === 'round') && !b0.rep.robots.crab.headVisible, '7 the demo carried on by itself to "they pop up": two round eyed stalks up, the old head hidden');
    await change(p, 'high', 'crab'); const b1 = await state(p, 'crab');
    ok((await crew(p)) && !b1.on.own && b1.on.ok, '7 forced to high with the stalks up: the crew\'s crab takes over, on screen (' + f(b1.on.x) + ', ' + f(b1.on.y) + ')'); ok(b1.units.length === 2 && b1.units.every(u => u.inScene && u.visible && u.style === 'round' && u.ball && u.joints.ext > .3 && Math.abs(u.joints.splay - Math.PI / 4) < .1) && b1.rep.added >= 10, '7 its stalks and base are drawn again on the new node, still up at 45 degrees (the rigs carried over: ext ' + b1.units.map(u => f(u.joints.ext)).join(', ') + ')');
    ok(!b1.rep.robots.crab.headVisible && b1.fitted.crab.length === 2 && b1.step >= 2 && b1.cap === b1.steps[b1.step], '7 the crew crab\'s own head is hidden, the fit state is as it was, the step and caption carry on (step ' + b1.step + ')');
    { const orphans = await p.evaluate(() => { let n = 0, sc = __li.campstart.rt().node(0); while (sc.parent) sc = sc.parent; sc.traverse(o => { if (/^mount_eye_stalk_/.test(o.name)) n++; }); return n; }); ok(orphans === 2, '7 exactly two stalks in the scene: none left behind from the display crab (' + orphans + ')'); }
    /* 3: during slot eyes, high to low */
    const s3 = await toStep(p, 13, 1.0), c0 = await state(p, 'crab'); ok(s3 === 13 && c0.units.length === 2 && c0.units.every(u => u.style === 'slot' && u.slots), '7 the demo carried on to the slot eyes (step 13)');
    await change(p, 'low', 'crab'); const c1 = await state(p, 'crab');
    ok(c1.on.own && c1.on.ok && c1.units.length === 2 && c1.units.every(u => u.inScene && u.visible && u.style === 'slot' && u.slots) && !c1.rep.robots.crab.headVisible && c1.step >= 13, '7 forced to low during the slot eyes: the display crab is back with two slot eyed stalks, head hidden, on screen, step ' + c1.step);
    { const st = await p.evaluate(() => { __mounts.manual(false); return __mounts.step(); }); await p.waitForFunction(a => __mounts.step() !== a, st, { timeout: 900000 }); await p.evaluate(() => __mounts.manual(true)); ok(true, '7 left to the page\'s own frames after the changes, the demo moves on by itself'); }
    const last = await toStep(p, 16, 1.0); await frames(p, 3); const z = await state(p, 'crab');
    ok(last === 16 && z.cap === z.steps[16] && z.units.length === 2 && z.units.every(u => u.stowed && u.room === false) && !z.rep.robots.crab.headVisible && z.on.ok, '7 the run reaches the last step (under a roof, folded down), crab on screen, two units, head hidden');
    await toStep(p, 0, .5); await frames(p, 2); const w = await state(p, 'crab'); ok(w.units.length === 0 && w.rep.added === 0 && w.rep.robots.crab.headVisible && w.on.ok, '7 and round again to standard: nothing fitted, the head back on show');
    ok(z.errs.length === 0 && w.errs.length === 0 && errs.length === 0, '7 crab demo through three forced changes: zero console errors ' + errs.concat(w.errs).slice(0, 2).join(' | '));
    if (process.argv.find(x => x.startsWith('shot='))) { await p.evaluate(() => { __mounts.demoHold(2); __mounts.advance(2.5); __mounts.view('quarter'); }); await change(p, 'high', 'crab'); await change(p, 'low', 'crab'); await p.evaluate(() => __mounts.advance(0)); await frames(p, 3); await p.screenshot({ path: process.argv.find(x => x.startsWith('shot=')).slice(5) }); const q = await state(p, 'crab'); console.log('shot: after two more forced changes, units ' + q.units.length + ', up ' + q.units.every(u => !u.stowed) + ', head visible ' + q.rep.robots.crab.headVisible + ', on screen ' + q.on.ok); }
    await c.close(); }
  { /* the plain game, fit=stalks: high (crew crab) to low (no crab) and back */
    const { p, c, errs } = await load('?game=gift&level=1&fit=stalks', ipad); await p.waitForFunction(() => __mounts.ready() && __mounts.units().length > 1, null, { timeout: 900000 }); await frames(p, 3);
    const a = await state(p, 'crab'); ok(a.units.length === 2 && !a.rep.robots.crab.headVisible, '7 plain game, fit=stalks, high tier: the crew crab has its two stalks, head hidden');
    const t0 = a.takeovers; await p.evaluate(() => __li.setQuality('low')); await p.waitForFunction(() => __li.ready && __li.campstart && __li.campstart.rt() && !__li.campstart.rt().sim().robots.some(r => r.kind === 'crab') && __mounts.units().length === 0, null, { timeout: 900000 }); await frames(p, 4);
    const b = await state(p, 'crab'), stray = await p.evaluate(() => { let n = 0, sc = __li.campstart.rt().node(0); while (sc.parent) sc = sc.parent; sc.traverse(o => { if (/^mount_/.test(o.name)) n++; }); return n; });
    ok(b.units.length === 0 && stray === 0 && b.rep.added === 0, '7 dropped to low (no crab in the crew): nothing of the stalks is left in the scene (' + stray + ' nodes)'); ok(b.fitted.crab.length === 2 && b.pend.crab === 2, '7 the fit state is untouched: the two stalks wait, undrawn, for the crab to come back');
    await p.evaluate(() => __li.setQuality('high')); await p.waitForFunction(() => __li.ready && __li.campstart && __li.campstart.rt() && __mounts.units().length > 1, null, { timeout: 900000 }); await frames(p, 4); const d = await state(p, 'crab');
    ok(d.units.length === 2 && d.units.every(u => u.inScene && u.visible && u.robot === 'crab') && !d.rep.robots.crab.headVisible && d.rep.robots.roller.headVisible && d.takeovers > t0, '7 back up to high: the crew crab has its two stalks again, head hidden; the roller keeps its head');
    ok(d.errs.length === 0 && errs.length === 0, '7 plain game through two changes: zero console errors ' + errs.concat(d.errs).slice(0, 2).join(' | ')); await c.close(); }
  { /* the roller head demo through one change, so it stays guarded */
    const { p, c, errs } = await load('?game=gift&level=1&head=demo', ipad); await p.waitForFunction(() => __mounts.ready() && __mounts.steps().length > 0, null, { timeout: 900000 }); await p.evaluate(() => { __mounts.demoHold(0); __mounts.demoRun(); __mounts.manual(true); });
    const s3 = await toStep(p, 3, 2), a = await state(p, 'roller'); ok(s3 === 3 && a.units.length === 1 && a.units[0].type === 'neck' && !a.units[0].stowed, '7 roller demo: run on to the peer, neck arm out');
    await change(p, 'low', 'roller'); const b = await state(p, 'roller'), u = b.units[0];
    ok(b.units.length === 1 && u.type === 'neck' && u.inScene && u.visible && u.headOnWrist && b.rep.robots.roller.headVisible && b.rep.robots.roller.headParent === 'mount_neck_turn' && !u.stowed && b.on.ok && b.step >= 3, '7 roller demo forced to low: the neck arm is drawn on the new node with the new head on its wrist, still out, roller on screen, step ' + b.step);
    const s11 = await toStep(p, 11, 1), d = await state(p, 'roller'); ok(s11 === 11 && d.units.length === 1 && d.units[0].type === 'camera' && !d.rep.robots.roller.headVisible && d.on.ok, '7 and it carries on to the camera head');
    ok(d.errs.length === 0 && errs.length === 0, '7 roller demo through a change: zero console errors ' + errs.concat(d.errs).slice(0, 2).join(' | ')); await c.close(); }
}
if (want(8)) {
  /* the same pace at any frame rate: the same demo seconds in frames of 1/120, 1/60, 1/10 and 1/2 s */
  const { p, c, errs } = await load('?game=gift&level=1&q=low&head=demo&bot=crab', { width: 698, height: 890 }); await p.waitForFunction(() => __mounts.ready() && __mounts.steps().length > 0 && __mounts.onScreen('crab').inScene, null, { timeout: 900000 });
  const runAt = (secs, dt) => p.evaluate(([s2, d2]) => { __mounts.demoHold(0); __mounts.demoRun(); __mounts.tickBy(s2, d2); const o = { step: __mounts.step(), j: __mounts.units().map(u => u.joints) }; __mounts.demoHold(0); return o; }, [secs, dt]);
  for (const secs of [9.5, 13, 61]) { const ref = await runAt(secs, 1 / 60), R = [await runAt(secs, 1 / 120), await runAt(secs, .1), await runAt(secs, .5)]; let worst = 0; for (const r of R) r.j.forEach((j, i) => { for (const k in j) worst = Math.max(worst, Math.abs(j[k] - ref.j[i][k])); });
    ok(R.every(r => r.step === ref.step && r.j.length === ref.j.length) && worst < .12, '8 after ' + secs + ' demo seconds the demo is on the same step (' + ref.step + ') at 1/120, 1/60, 1/10 and 1/2 s a frame, joints within ' + f(worst) + ' of each other'); }
  const e = await p.evaluate(() => __mounts.errs()); ok(e.length === 0 && errs.length === 0, '8 zero console errors ' + errs.concat(e).slice(0, 2).join(' | ')); await c.close();
}
await browser.close();
console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ')'); process.exit(fails ? 1 : 0);
