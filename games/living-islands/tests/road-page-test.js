/* ROAD WORK PARTS, TOW HITCH AND TRAILER (road.js, head/road_model.js), page test: headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/road-page-test.js [only=1,2,3,4,5,6]      (slow: allow 15 minutes; one page test at a time)
   1 the plain level link (?game=gift&level=1&q=low, 700x1000): nothing of this is fetched, zero added nodes
   2 &fit=hopper,spreader,blade,rake,hitch,trailer: each part the rule allows is on the roller at its mount, in metres, under the robot's node; the rake is refused in plain words (its mounts are
     taken); the trailer is hitched, its eye on the pin, its wheels on the ground; the blade lowers to the ground and tilts to its stop
   3 &fit=collector:hitch,collector:trailer,collector:hopper,roller:hopper,roller:spreader: the collector takes the hopper on its large chassis socket; it also tows a trailer
   4 the demo (?game=gift&level=1&road=demo&q=low, 700x1000): every step runs; pile + hopper + ground is 48 kg at every sample and the chips drawn agree with the count (3 a kg); the hopper
     fills by the claw, empties by the spreader at 10 kg a metre, the strip is rolled flat without a count changing; the refusal is shown; through the corner the trailer's eye stays on the pin
     and its axle never moves sideways
   5 the demo at 1180x820 without q=low runs to its end with the same counts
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
async function load(qs, size, road) {
  const c = await browser.newContext({ viewport: size || { width: 700, height: 1000 } });
  if (require('node:fs').existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('request', r => reqs.push(r.url()));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && __li.campstart && __li.campstart.rt() && __li.campstart.rt().sim().robots.every((r, i) => __li.campstart.rt().node(i)), null, { timeout: 900000 });
  if (road) await p.waitForFunction(() => window.__road && __road.ready(), null, { timeout: 900000 });
  return { p, c, errs, reqs };
}
const frames = async (p, k) => { const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + k, { timeout: 900000 }); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const sound = s => s.audit.length === 0 && s.model.all === s.model.origin && (!s.chips || (s.chips.pile === s.perKg * s.model.piles && s.chips.held + s.chips.fall + s.chips.hopper === s.perKg * (s.model.scoops + s.model.hoppers) && (s.chips.held === 0 || s.chips.held === s.perKg * s.model.scoops) && s.chips.hopper >= s.perKg * s.model.hoppers && s.chips.drop + s.chips.loose + s.chips.packed === s.perKg * s.model.ground));

if (want(1)) {
  const { p, c, errs, reqs } = await load('?game=gift&level=1&q=low'); await frames(p, 3);
  const r = await p.evaluate(() => { let n = 0, sc = __li.campstart.rt().node(0); while (sc.parent) sc = sc.parent; sc.traverse(o => { if (/^road_/.test(o.name)) n++; }); return { n, road: typeof window.__road, model: typeof window.LI_ROAD_MODEL, hook: typeof window.LI_ROAD }; });
  ok(r.n === 0, '1 nothing fitted: zero added nodes (' + r.n + ')'); ok(r.road === 'undefined' && r.model === 'undefined' && r.hook === 'undefined' && !reqs.some(u => /road(_model)?\.js/.test(u)), '1 neither road file is fetched on the plain link');
  ok(errs.length === 0, '1 zero console errors ' + errs.slice(0, 2).join(' | ')); await c.close();
}
if (want(2)) {
  const { p, c, errs } = await load('?game=gift&level=1&q=low&fit=hopper,spreader,blade,rake,hitch,trailer', null, true); await frames(p, 3);
  const g = () => p.evaluate(() => ({ rep: __road.report(), units: __road.units(), fitted: __road.fitted(), res: __road.results(), tow: __road.tow('roller'), errs: __road.errs(), notes: __road.notes(), body: __road.body('roller'), mounts: __mounts.report().added }));
  const r = await g(), by = part => r.units.find(u => u.part === part && u.unit === 'roller');
  for (const [part, mount] of [['hopper', 'back'], ['spreader', 'tail'], ['front_blade', 'nose'], ['tow_hitch', 'tow']]) { const u = by(part);
    ok(u && u.mount === mount && u.underRobot && u.inScene && u.visible && u.tris > 20 && dist(u.base, u.mountWorld) < .002 && Math.abs(u.scale - 1) < .01, '2 the ' + part + ' is on the roller\'s ' + mount + ' mount: under its node, at the mount (off by ' + (u ? f(dist(u.base, u.mountWorld)) : '?') + ' m), drawn in metres, ' + (u && u.tris) + ' triangles'); }
  const rk = r.res.find(x => x.part === 'edging_rake'); ok(rk && rk.ok === false && rk.why === 'mount_taken' && /taken by/.test(rk.text) && !by('edging_rake'), '2 the rake is refused, in words, and not drawn: "' + (rk && rk.text) + '"');
  ok(r.res.filter(x => x.ok).length === 5 && r.fitted.roller.length === 4 && r.fitted.roller_trailer.length === 0, '2 five of the six words are fitted or hitched');
  ok(r.tow && r.tow.hitched && r.tow.gap < .04 && Math.abs(r.tow.wheelY - .22) < .08, '2 the trailer is hitched: its eye is on the hitch pin (' + (r.tow && f(r.tow.gap)) + ' m off), its wheels are on the ground (axle ' + (r.tow && f(r.tow.wheelY)) + ' m up)');
  ok(r.rep.added >= 20 && r.rep.tris > 800 && r.rep.tris < 9000, '2 ' + r.rep.added + ' nodes, ' + r.rep.tris + ' triangles in all (limit 9000)'); ok(r.mounts === 0, '2 the head parts\' layer has added nothing');
  /* the blade: lowered, its edge is at the ground under the robot; tilted past its stop, it stays at 15 degrees; raised again it is clear */
  const bl = await p.evaluate(() => { const out = {}; const B = __road.body('roller'), u = () => __road.units().find(x => x.part === 'front_blade'); out.rest = u().edge[1] - B.y; __road.joint('roller', 'front_blade', 'lift', 0); __road.joint('roller', 'front_blade', 'tilt', 9); __road.run(3); const a = u(); out.down = a.edge[1] - B.y; out.tilt = a.joints.tilt; out.lift = a.joints.lift; __road.joint('roller', 'front_blade', 'lift', 9); __road.joint('roller', 'front_blade', 'tilt', 0); __road.run(3); const b = u(); out.up = b.edge[1] - B.y; out.liftUp = b.joints.lift; return out; });
  ok(bl.rest > .15 && Math.abs(bl.down) < .07 && bl.lift === 0, '2 the blade is raised when fitted (edge ' + f(bl.rest) + ' m up) and lowers to the ground (' + f(bl.down) + ' m)'); ok(Math.abs(bl.tilt - .26) < 1e-6 && Math.abs(bl.liftUp - .6) < 1e-6 && bl.up > bl.rest, '2 it tilts to its stop (' + f(bl.tilt) + ' rad) and lifts to its stop (edge ' + f(bl.up) + ' m up)');
  /* taken off, a part leaves nothing behind */
  const off = await p.evaluate(() => { const a = __road.report().added, r = __road.unfit('roller', 'nose'), b = __road.report(), names = Object.keys(b.names).filter(k => /blade/.test(k)).length; const r2 = __road.fit('roller', 'nose', 'edging_rake'); return { a, ok: r.ok, b: b.added, names, r2: r2.ok, rake: __road.units().some(u => u.part === 'edging_rake' && u.mount === 'nose') }; });
  ok(off.ok && off.b < off.a && off.names === 0, '2 the blade taken off: nothing of it is left (' + off.a + ' nodes, then ' + off.b + ')'); ok(off.r2 && off.rake, '2 and the rake now fits the free nose mount');
  await frames(p, 3); const e = await g(); ok(e.errs.length === 0 && errs.length === 0, '2 zero console errors ' + errs.concat(e.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(3)) {
  const { p, c, errs } = await load('?game=gift&level=1&q=low&fit=collector:hitch,collector:trailer,collector:hopper,roller:hopper,roller:spreader', null, true); await frames(p, 3);
  const r = await p.evaluate(() => ({ units: __road.units(), fitted: __road.fitted(), res: __road.results(), tow: __road.tow('family'), errs: __road.errs(), rep: __road.report() }));
  const h = r.units.find(u => u.unit === 'family' && u.part === 'tow_hitch'), th = r.units.find(u => u.unit === 'family' && u.part === 'hopper'), rh = r.units.find(u => u.unit === 'roller' && u.part === 'hopper'), res = r.res.find(x => x.kind === 'family' && x.part === 'hopper');
  ok(h && h.mount === 'tow' && h.underRobot && dist(h.base, h.mountWorld) < .002, '3 the collector has the tow hitch on its tow point'); ok(r.tow && r.tow.hitched && r.tow.gap < .04, '3 its trailer is hitched, eye on pin (' + (r.tow && f(r.tow.gap)) + ' m off)');
  ok(res && res.ok && res.on === 'family' && res.mount === 'back' && !res.refusedOnRobot, '3 the collector takes the hopper on its large chassis socket (owner\'s drawing 01-Collector)');
  ok(th && th.underRobot && !th.underTrailer && th.visible && th.tris > 100 && dist(th.base, th.mountWorld) < .002 && r.fitted.family.some(x => x.part === 'hopper' && x.mount === 'back'), '3 that hopper is drawn on the robot, at the chassis socket'); ok(rh && rh.mount === 'back' && rh.underRobot && r.units.some(u => u.unit === 'roller' && u.part === 'spreader' && u.mount === 'tail'), '3 the roller named in the same flag has its hopper and spreader');
  ok(r.errs.length === 0 && errs.length === 0, '3 zero console errors ' + errs.concat(r.errs).slice(0, 2).join(' | ')); await c.close();
}
async function demo(tag, qs, size) {
  const { p, c, errs } = await load(qs, size, true); await frames(p, 3);
  const st = () => p.evaluate(() => ({ s: __road.stone(), cap: __road.caption(), count: __road.countLine(), tag: __road.tag(), fitted: __road.fitted(), body: __road.body('roller'), errs: __road.errs(), ref: __road.refusal() }));
  /* run on to a tag in half-second pieces; every piece the stone must be sound */
  const to = async (t, max, fine) => p.evaluate(a => { const sound = s => s.audit.length === 0 && s.model.all === s.model.origin && s.chips.pile === s.perKg * s.model.piles && s.chips.held + s.chips.fall + s.chips.hopper === s.perKg * (s.model.scoops + s.model.hoppers) && (s.chips.held === 0 || s.chips.held === s.perKg * s.model.scoops) && s.chips.hopper >= s.perKg * s.model.hoppers && s.chips.drop + s.chips.loose + s.chips.packed === s.perKg * s.model.ground;
    let bad = 0, k = 0, maxHop = 0, maxHeld = 0, caps = {}, gap = 1e9, inScoop = 0; const step = a.fine ? .1 : .5; for (; k < a.max / step && __road.tag() !== a.t && !__road.done(); k++) { __road.run(step); const s = __road.stone(); const g = __road.gap(); if (g !== null) gap = Math.min(gap, g); if (s.chips.held > 0 && /in the scoop 10 kg/.test(__road.countLine())) inScoop++; if (!sound(s) || s.model.all !== 48) bad++; maxHop = Math.max(maxHop, s.model.hoppers); maxHeld = Math.max(maxHeld, s.chips.held); caps[__road.caption()] = 1; } return { bad, secs: +(k * step).toFixed(1), there: __road.tag() === a.t, maxHop, maxHeld, gap, inScoop, caps: Object.keys(caps).length }; }, { t, max: max || 300, fine });
  let s = await st(); ok(s.tag === 'a' && /Standard/.test(s.cap) && Object.keys(s.fitted).every(k => s.fitted[k].length === 0) && s.s.model.piles === 48 && s.s.chips.pile === 144 && sound(s.s), tag + ' (a) the roller as it is: nothing fitted; a pile of 48 kg, 144 chips');
  let r = await to('b'); s = await st(); ok(r.there && s.fitted.roller.map(x => x.mount + ':' + x.part).sort().join() === 'back:hopper,tail:spreader,wrist:scoop' && /large mount/.test(s.cap), tag + ' (b) hopper on the back deck, spreader on the tail, scoop on the wrist'); let gapMin = r.gap;
  r = await to('c'); gapMin = Math.min(gapMin, r.gap); r = await to('d', 60, true); s = await st(); gapMin = Math.min(gapMin, r.gap);
  ok(r.there && r.bad === 0 && s.s.model.piles === 18 && s.s.model.hoppers === 30 && s.s.model.scoops === 0 && r.maxHeld === 30 && r.maxHop === 30, tag + ' (c) the scoop loaded 30 kg in three scoops of 10 (30 chips lying in the bucket at a time); the pile went down to 18 kg; sound at every one of ' + Math.round(r.secs * 10) + ' samples');
  ok(r.inScoop > 5, tag + ' (c) while it is carried the stone is counted "in the scoop 10 kg" on the count line (' + r.inScoop + ' samples)'); ok(r.secs <= 16, tag + ' (c) loading takes ' + r.secs + ' s (limit 16; it took 32.4 s with the claw)');
  const x0 = s.body, spin0 = s.body.spin; r = await to('e'); gapMin = Math.min(gapMin, r.gap); s = await st(); const moved = Math.hypot(s.body.x - x0.x, s.body.z - x0.z);
  ok(r.there && r.bad === 0 && s.s.model.ground === 30 && s.s.model.hoppers === 0 && s.s.model.piles === 18 && s.s.model.packed === 0, tag + ' (d) it drove ' + f(moved) + ' m: 30 kg on the ground, the hopper empty (down by the same 30), pile untouched'); ok(Math.abs(moved - 3.02) < .12 && s.s.segs === 30 && s.s.chips.loose + s.s.chips.drop === 90 && s.body.spin > spin0 + 3, tag + ' (d) 10 kg a metre in 30 drops; 90 chips lie loose; the drum turned ' + f(s.body.spin - spin0) + ' rad');
  const loose = s.s.chipY.loose, spin1 = s.body.spin; r = await to('e_done'); s = await st(); gapMin = Math.min(gapMin, r.gap); ok(gapMin >= 2, tag + ' (a to e) the collector stands clear of the roller: their boxes are never nearer than ' + f(gapMin) + ' m (limit 2)');
  ok(r.there && r.bad === 0 && s.s.model.packed === 30 && s.s.model.ground === 30 && s.s.segsPacked === 30 && s.s.chips.packed === 90, tag + ' (e) rolled back over the strip: all 30 kg packed, no count changed'); await p.evaluate(() => __road.run(1)); s = await st(); ok(s.s.chipY.packed < loose * .6 && s.body.spin < spin1 - 3, tag + ' (e) the stones are visibly flatter (' + f(s.s.chipY.packed) + ' m high against ' + f(loose) + ' m loose); the drum turned back ' + f(spin1 - s.body.spin) + ' rad');
  r = await to('f1'); await p.evaluate(() => __road.run(1)); s = await st(); ok(r.there && s.ref === 'the hopper needs a large mount: Wrist tool socket is small' && s.cap.indexOf(s.ref) > 0 && !(s.fitted.family || []).length, tag + ' (f) a hopper on the collector\'s small wrist socket is refused, the caption says why, and nothing is fitted: ' + s.cap);
  r = await to('f3'); s = await st(); const t0 = await p.evaluate(() => ({ tow: __road.tow('family'), B: __road.body('family'), units: __road.units().filter(u => /family/.test(u.unit)).map(u => u.unit + ':' + u.mount + ':' + u.part).sort().join() }));
  ok(r.there && t0.units === 'family:tow:tow_hitch,family_trailer:bed:hopper' && t0.tow.hitched && t0.tow.gap < .04, tag + ' (f) it has the hitch; the trailer is hitched (' + f(t0.tow.gap) + ' m off the pin) with the hopper on its bed');
  /* the corner: the eye stays on the pin, the axle is never moved sideways, and the trailer lags the robot's turn (it is pulled, not fixed to it) */
  const cor = await p.evaluate(() => { const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let gap = 0, lag = 0, k = 0; const y0 = __road.body('family').yaw, p0 = __road.tow('family').pose; for (; k < 400 && !__road.done(); k++) { __road.run(.25); const t = __road.tow('family'), B = __road.body('family'); gap = Math.max(gap, t.gap); lag = Math.max(lag, Math.abs(wrap(B.yaw - t.pose.yaw))); } const t = __road.tow('family'), B = __road.body('family'); return { gap, lag, k, gapMax: t.gapMax, slip: t.slipMax, turned: Math.abs(wrap(B.yaw - y0)), trailerTurned: Math.abs(wrap(t.pose.yaw - p0.yaw)), went: Math.hypot(t.pose.x - p0.x, t.pose.z - p0.z), wheelY: t.wheelY, done: __road.done() }; });
  ok(cor.done && Math.abs(cor.turned - Math.PI / 2) < .05 && cor.trailerTurned > 1.0 && cor.went > 3, tag + ' (f) it towed the trailer round a corner: the robot turned ' + f(cor.turned) + ' rad, the trailer ' + f(cor.trailerTurned) + ' rad, and went ' + f(cor.went) + ' m');
  ok(cor.gap < .05 && cor.gapMax < .05, tag + ' (f) the trailer\'s eye stayed on the hitch pin all the way (most ' + f(cor.gapMax) + ' m off, limit 0.05)'); ok(cor.slip < .004, tag + ' (f) its axle never moved sideways (most ' + cor.slip.toExponential(1) + ' m in a step)'); ok(cor.lag > .25 && cor.lag < 1.2, tag + ' (f) it lagged the robot\'s turn by up to ' + f(cor.lag) + ' rad: pulled, not fixed'); ok(Math.abs(cor.wheelY - .22) < .08, tag + ' (f) its wheels stayed on the ground');
  await frames(p, 4); s = await st(); ok(sound(s.s) && s.s.model.all === 48 && /End of the demo/.test(s.cap) && /In all 48 kg/.test(s.count), tag + ' the end: ' + s.count);
  ok(s.errs.length === 0 && errs.length === 0, tag + ' zero console errors ' + errs.concat(s.errs).slice(0, 2).join(' | ')); await c.close();
}
if (want(4)) await demo('4', '?game=gift&level=1&road=demo&q=low', { width: 700, height: 1000 });
if (want(5)) await demo('5', '?game=gift&level=1&road=demo', { width: 1180, height: 820 });
/* 6 FRAME RATE (the device fault of 5 December: on a real iPad at 60 frames a second the boom stretched out of the picture after the first dig). The demo is stepped by a fixed dt through
     steps a to e: 1/120, 1/60, 1/10 and 1/2 s, at three screen sizes. In two of the runs the roller's node is thrown 40 m away and turned before EVERY step, as another part of the page may
     leave it: the demo must not read that pose. Each run: three scoops land (30 kg in the hopper at the start of d), step c under 16 demo-seconds and within 10 per cent of the 1/60 run, the
     boom never points outside the arc between pile and hopper by more than 0.35 rad, and the bucket (while shown), the pile and the hopper's rim stay inside the frame (within 0.92 of half the screen) from c to e. */
async function rate(tag, qs, size, dt, jolt) {
  const { p, c, errs } = await load(qs, size, true); await frames(p, 3);
  const r = await p.evaluate(a => { const wrap = x => { while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; }; const drift0 = __road.drift(); __road.freeze(true); let t = 0, worst = 0, where = '', yawOff = 0, atD = null, scoops = 0, was = 0; const n = Math.max(1, Math.round(.1 / a.dt));
    while (t < 90 && __road.tag() !== 'f1' && !__road.done()) { __road.step(a.dt, n, a.jolt); t += a.dt * n; const tg = __road.tag(), s = __road.stone().model; if (s.scoops > 0 && !was) scoops++; was = s.scoops; if (tg === 'd' && !atD) atD = s;
      if (/^[cde]/.test(tg)) { const o = __road.onscreen(); if (o) for (const k in o) if (k !== 'worst') { const m = Math.max(Math.abs(o[k][0]), Math.abs(o[k][1])); if (m > worst) { worst = m; where = tg + ' ' + k; } } }
      if (tg[0] === 'c') { const b = __road.boom(); if (b.shown && b.fold < .05 && b.aim.hopper !== null) yawOff = Math.max(yawOff, Math.max(0, Math.abs(wrap(b.yaw - b.aim.pile)) + Math.abs(wrap(b.yaw - b.aim.hopper)) - Math.abs(wrap(b.aim.pile - b.aim.hopper))) / 2); } }
    return { T: __road.times(), worst, where, yawOff, atD, scoops, end: __road.stone().model, audit: __road.stone().audit, drift0, drift: __road.drift(), errs: __road.errs() }; }, { dt, jolt });
  const cs = r.T.d - r.T.c, name = tag + ' ' + size.width + 'x' + size.height + (/q=low/.test(qs) ? ' q=low' : '') + ' dt ' + (dt < .05 ? '1/' + Math.round(1 / dt) : dt) + (jolt ? ' (node thrown ' + jolt * 5 + ' m before every step)' : '');
  ok(r.scoops === 3 && r.atD && r.atD.hoppers === 30 && r.atD.scoops === 0 && r.atD.piles === 18, name + ': three scoops landed, 30 kg in the hopper when it drives off');
  ok(cs > 5 && cs <= 16 && r.T.f1 !== undefined, name + ': step c takes ' + f(cs) + ' demo-seconds (limit 16) and the demo runs on to step f');
  ok(r.yawOff <= .35, name + ': the boom stays between the pile and the hopper (' + f(r.yawOff) + ' rad outside at most)');
  ok(r.worst <= .92, name + ': bucket, pile and hopper rim stay in the frame from c to e (worst ' + f(r.worst) + ' of the half-screen, ' + r.where + ')');
  ok(r.end.ground === 30 && r.end.all === 48 && r.audit.length === 0 && errs.length === 0 && r.errs.length === 0, name + ': 30 kg laid, 48 kg in all, no errors');
  if (jolt) ok(r.drift > 30, name + ': the test did throw the node (' + f(r.drift) + ' m seen)'); else console.log('INFO ' + name + ': in ' + 'the frames before the test took hold, the page had moved a seated robot by ' + f(r.drift0) + ' m at most');
  await c.close(); return { cs, T: r.T };
}
if (want(6)) { const D0 = '?game=gift&level=1&road=demo', ipad = { width: 698, height: 890 };
  const ref = await rate('6', D0, ipad, 1 / 60, 0), runs = [await rate('6', D0, ipad, 1 / 120, 8), await rate('6', D0, ipad, 1 / 60, 8), await rate('6', D0, { width: 1180, height: 820 }, .1, 0), await rate('6', D0, ipad, .5, 0)];
  const far = runs.map(x => Math.max(Math.abs(x.cs - ref.cs) / ref.cs, Math.abs(x.T.f1 - ref.T.f1) / ref.T.f1)); ok(far.every(x => x <= .1), '6 the same demo-seconds at 1/120, 1/60, 1/10 and 1/2 s a step: step c and the start of step f differ by ' + far.map(x => (x * 100).toFixed(1) + '%').join(', ') + ' from the 1/60 run (limit 10%)');
  await rate('6', D0 + '&q=low', { width: 700, height: 1000 }, 1 / 60, 0);
  /* the cause found: the page's automatic quality step rebuilds the scene (new robot nodes) a few seconds in, on a real device only. Here the quality is changed by hand in the middle of a carry,
     again while the strip is laid and again while the trailer is towed: the demo must run on to its end with every part drawn on the new nodes and no stone lost */
  { const { p, c, errs } = await load(D0, ipad, true); await frames(p, 3); await p.evaluate(() => __road.freeze(true));
    const go = (tag, extra) => p.evaluate(a => { let t = 0; while (t < 90 && __road.tag() !== a.tag && !__road.done()) { __road.step(1 / 60, 6); t += .1; } __road.step(1 / 60, Math.round(a.extra * 60)); return __road.tag(); }, { tag, extra });
    const change = async q => { await p.evaluate(x => __li.setQuality(x), q); await frames(p, 4); return p.evaluate(() => ({ rebound: __road.rebound(), units: __road.units().filter(u => u.underRobot && u.visible).map(u => u.unit + ':' + u.part).sort().join(), stone: __road.stone().model, on: __road.onscreen() })); };
    await go('c_carry', .25); const a = await change('low'); ok(a.rebound >= 1 && a.units === 'roller:hopper,roller:spreader' && a.stone.scoops === 10 && a.stone.all === 48, '6 quality changed in the middle of a carry: hopper and spreader are drawn on the roller\'s new node, 10 kg still in the scoop');
    await go('d', 3); const b = await change('high'); ok(b.rebound > a.rebound && b.units === 'roller:hopper,roller:spreader' && b.stone.ground > 0 && b.stone.all === 48 && b.on && b.on.worst <= .92, '6 changed again while the strip is laid: still drawn, still in the frame, 48 kg in all');
    await go('f3corner', 1); const d = await change('low'); await go('end', .5); const e = await p.evaluate(() => ({ done: __road.done(), tow: __road.tow('family'), stone: __road.stone(), errs: __road.errs(), T: __road.times() }));
    ok(d.units.indexOf('family:tow_hitch') >= 0 && e.done && e.tow && e.tow.hitched && e.tow.gap < .04, '6 changed a third time in the corner: the hitch is on the collector\'s new node, the trailer\'s eye stays on the pin (' + (e.tow && f(e.tow.gap)) + ' m), the demo reaches its end');
    ok(e.stone.model.ground === 30 && e.stone.model.piles === 18 && e.stone.model.all === 48 && e.stone.audit.length === 0 && e.errs.length === 0 && errs.length === 0, '6 after three scene rebuilds: 30 kg laid, 18 in the pile, nothing lost, no errors ' + e.errs.concat(errs).join(' | ')); await c.close(); } }

await browser.close();
console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
