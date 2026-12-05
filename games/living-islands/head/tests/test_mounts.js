// Tests for the modular mounts, the neck arm and the eye stalks, the pure model (head/mounts_model.js).
// Run: node head/tests/test_mounts.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const M = require('../mounts_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? .03 : e), f = v => (+v).toFixed(3);
const B = { x: 10, y: 2, z: -4, yaw: .4, k: 1.5, mount: [0, .72, -.052] }, B0 = { x: 0, y: 0, z: 0, yaw: 0, k: 1, mount: [0, .72, -.052] };
const run = (r, s, body, each) => { const dt = 1 / 30; for (let t = 0; t < s; t += dt) { M.step(r, dt, body || B); if (each) each(r); } return r; };
const quiet = (r, s, body) => { r.idleAt = 1e9; return run(r, s, body); };   /* settle with the idle glance held off (the glance has its own test) */
const NJ = M.PARTS.neck_arm.joints, SJ = M.PARTS.eye_stalk.joints;

/* ---- 1 the mount table ---- */
{ const r = M.mountsOf('roller'), c = M.mountsOf('crab');
  ok(r.some(m => m.id === 'head' && m.size === 'small' && m.source.node === 'head' && m.carries === 'head'), '1 the roller has a small mount where its own head sits, and that mount carries the head');
  ok(c.filter(m => m.size === 'small').length === 2 && c.filter(m => m.size === 'small').every(m => m.source.top), '1 the crab has two small mounts on top of its shell');
  ok(r.concat(c).every(m => M.SIZES.indexOf(m.size) >= 0) && M.SIZES.length === 2 && M.SIZES.join() === 'small,large', '1 every mount is one of two sizes: small, large');
  ok(r.some(m => m.size === 'large') && c.some(m => m.size === 'large'), '1 each has a large mount too');
  ok(M.mountsOf('nobody').length === 0 && M.mountOf('roller', 'nope') === null, '1 an unknown robot or mount has nothing');
  const cl = M.mountOf('crab', 'shell_l').source.top, cr = M.mountOf('crab', 'shell_r').source.top; ok(cl[0] === -cr[0] && cl[1] === cr[1] && cl[0] > 0, '1 the two shell mounts are a mirrored pair'); }

/* ---- 2 the part table (catalogue entries) ---- */
{ const L = M.partsList(), words = t => t.trim().split(/\s+/).length;
  ok(L.length === 3 && L.some(p => p.id === 'neck_arm') && L.some(p => p.id === 'eye_stalk') && L.some(p => p.id === 'camera_head'), '2 three parts are exported: neck arm, eye stalk, camera head');
  ok(L.every(p => p.name && p.size === 'small' && p.price > 0 && p.proposal === true), '2 each has a name, a mount size and a PROPOSAL price (' + L.map(p => p.name + ' ' + p.price).join(', ') + ')');
  ok(L.every(p => words(p.text) <= 12 && words(p.text) >= 3), '2 each catalogue line is at most 12 words (' + L.map(p => words(p.text)).join(', ') + ')');
  ok(L.find(p => p.id === 'neck_arm').joints.map(j => j.id).join() === 'sw,lean,elbow,ext,wrist,turn,roll', '2 the neck arm lists its joints: swivel, lean, elbow, telescopic, wrist nod, turn, tilt');
  ok(L.find(p => p.id === 'eye_stalk').joints.map(j => j.id).join() === 'ext,sw,tilt' && L.every(p => p.joints.every(j => j.min < j.max)), '2 the eye stalk lists extend, swivel, nod; every joint has limits');
  ok(M.PARTS.neck_arm.price === 160 && M.PARTS.eye_stalk.price === 60 && M.PARTS.camera_head.price === 120, '2 the proposal prices are 160, 60 and 120');
  ok(L.find(p => p.id === 'camera_head').joints.map(j => j.id).join() === 'h,yaw,pitch,roll,ex,ey,lid', '2 the camera head lists its pole, turn, nod, tilt, and its eye: pupil across, pupil up and down, lid'); }

/* ---- 3 the fit rule ---- */
{ const S = M.fitState(); M.addRobot(S, 'r1', 'roller'); M.addRobot(S, 'r2', 'crab');
  ok(M.fittedOf(S, 'r1').length === 0 && M.fittedOf(S, 'r2').length === 0, '3 a new robot has nothing fitted');
  ok(M.canFit(S, 'r1', 'head', 'neck_arm').ok && M.fittedOf(S, 'r1').length === 0, '3 asking is not fitting');
  ok(M.fit(S, 'r1', 'head', 'neck_arm').ok && M.fittedOf(S, 'r1')[0].part === 'neck_arm', '3 a small part fits a free small mount');
  const t = M.fit(S, 'r1', 'head', 'eye_stalk'); ok(!t.ok && t.why === 'mount_taken' && S.r1.fitted.head === 'neck_arm', '3 a taken mount refuses a second part (' + t.why + ') and keeps the first');
  const w = M.fit(S, 'r1', 'deck', 'neck_arm'); ok(!w.ok && w.why === 'wrong_size' && !S.r1.fitted.deck, '3 a small part does not fit a large mount (' + w.why + ')');
  ok(M.fit(S, 'r2', 'shell_l', 'eye_stalk').ok && M.fit(S, 'r2', 'shell_r', 'eye_stalk').ok && M.fittedOf(S, 'r2').length === 2, '3 the crab takes one stalk on each shell mount');
  ok(M.fit(S, 'r2', 'nope', 'eye_stalk').why === 'unknown_mount' && M.fit(S, 'r2', 'deck', 'laser').why === 'unknown_part' && M.fit(S, 'r9', 'head', 'neck_arm').why === 'unknown_robot', '3 unknown mount, part and robot are refused by name');
  const u = M.unfit(S, 'r1', 'head'); ok(u.ok && u.part === 'neck_arm' && M.fittedOf(S, 'r1').length === 0 && M.fit(S, 'r1', 'head', 'eye_stalk').ok, '3 unfitting frees the mount, and ANY small part then fits it (a stalk on the head socket)');
  ok(M.unfit(S, 'r1', 'deck').why === 'nothing_fitted', '3 unfitting an empty mount is refused');
  const S2 = M.fitState(); M.addRobot(S2, 'c', 'crab'); ok(M.fit(S2, 'c', 'shell_l', 'neck_arm').ok, '3 nothing is bespoke: the neck arm fits a crab shell mount by the same rule'); }

/* ---- 4 the flag ---- */
{ ok(M.fromFlag('').length === 0 && M.fromFlag(null).length === 0 && M.fromFlag('junk').length === 0, '4 no flag, or an unknown word: nothing fitted');
  const a = M.fromFlag('neck'); ok(a.length === 1 && a[0].kind === 'roller' && a[0].mount === 'head' && a[0].part === 'neck_arm', '4 fit=neck: the neck arm on the roller\'s head socket');
  const b = M.fromFlag('stalks'); ok(b.length === 2 && b.every(x => x.kind === 'crab' && x.part === 'eye_stalk') && b[0].mount !== b[1].mount, '4 fit=stalks: an eye stalk on each of the crab\'s two shell mounts');
  ok(M.fromFlag('neck, stalks').length === 3, '4 fit=neck,stalks: all three');
  { const c = M.fromFlag('camera'); ok(c.length === 1 && c[0].kind === 'roller' && c[0].mount === 'head' && c[0].part === 'camera_head', '4 fit=camera: the camera head on the roller\'s head socket'); const S = M.fitState(); M.addRobot(S, 'r', 'roller'); const res = M.fromFlag('neck,camera').map(x => M.fit(S, 'r', x.mount, x.part)); ok(res[0].ok && !res[1].ok && res[1].why === 'mount_taken', '4 fit=neck,camera: one socket, so the second is refused (' + res[1].why + ')'); }
  const S = M.fitState(); M.addRobot(S, 'r', 'roller'); M.addRobot(S, 'c', 'crab'); ok(M.fromFlag('neck,stalks').every(x => M.fit(S, x.kind === 'roller' ? 'r' : 'c', x.mount, x.part).ok), '4 every fit of the flag passes the fit rule'); }

/* ---- 5 the neck arm at rest: folded small, head level, over the mount ---- */
{ const r = M.createNeck(), c = M.neckChain(r), g = M.neckGaze(r), G = M.PARTS.neck_arm.geo;
  ok(r.mood === 'rest' && M.settled(r) && M.inLimits(r), '5 a fresh neck arm is at rest, still and inside its limits');
  ok(near(g.pitch, 0, .01) && near(g.yaw, 0, .01), '5 at rest the face is level and forward (pitch ' + f(g.pitch) + ')');
  { const sk = M.mountOf('roller', 'head').source.socket, h = M.neckHeadAt(r, B0), own = [0, .885, .01];   /* the roller's own head place, measured on its model */
    ok(near(sk.at[1] + sk.pivot, B0.mount[1], 1e-9) && near(h.x, own[0], .004) && near(h.y, own[1], .004) && near(h.z, own[2], .004), '5 folded, the head sits exactly where the standard head sits (' + [h.x, h.y, h.z].map(f).join(', ') + ' for 0, 0.885, 0.010)');
    ok(near(c.head[1], G.REST_HEAD[1], .004) && near(c.head[2], G.REST_HEAD[2], .004), '5 and that is the part\'s stated rest place'); }
  ok(c.elbow[2] < -.12 && c.elbow[1] < .22 && c.wrist[1] < c.elbow[1], '5 folded: the elbow stands back behind the head and the second link comes down forward from it (elbow z ' + f(c.elbow[2]) + ', y ' + f(c.elbow[1]) + ')');
  ok(near(Math.hypot(c.elbow[1], c.elbow[2]), G.L1, 1e-9) && near(Math.hypot(c.wrist[1] - c.elbow[1], c.wrist[2] - c.elbow[2]), G.L2, 1e-9), '5 the links keep their lengths');
  run(r, 3); ok(M.settled(r) && near(M.neckGaze(r).pitch, 0, .01) && r.acts === 0, '5 left alone for 3 s it has not moved'); }

/* ---- 6 limits are never exceeded, whatever is asked ---- */
{ let bad = 0, steps = 0; const acts = [r => M.neckLookAt(r, { x: 30, y: 9, z: 20 }), r => M.neckPeer(r, { x: 10.2, y: 2, z: -3.2 }), r => M.neckScan(r), r => M.neckFloor(r, M.floorAhead(B, 1.05)), r => M.neckRefused(r, { x: 9, y: 2, z: -5 }), r => M.setCharge(r, .05), r => M.setCharge(r, .9), r => M.neckLookAt(r, { x: 10, y: -30, z: -4.01 }), r => M.neckLookAt(r, { x: 10, y: 60, z: -4.3 }), r => M.rest(r)];
  const r = M.createNeck({ seed: 3 }); for (let i = 0; i < 60; i++) { acts[(i * 7) % acts.length](r); run(r, .2 + (i % 5) * .35, B, x => { steps++; if (!M.inLimits(x)) bad++; }); }
  ok(bad === 0 && steps > 1000, '6 neck arm: ' + steps + ' steps through every act in a jumble, no joint ever past its limit');
  let bad2 = 0; const s = M.createStalk({ side: 1 }), sa = [x => M.stalkPop(x), x => M.stalkLookAt(x, { x: -40, y: 30, z: 9 }), x => M.stalkScan(x), x => M.stalkRefused(x, { x: 10, y: -9, z: -4.2 }), x => M.setCharge(x, .05), x => M.setCharge(x, .9), x => M.stalkPeer(x, { x: 10.1, y: 0, z: -4 }), x => M.stalkRetract(x)];
  for (let i = 0; i < 60; i++) { sa[(i * 5) % sa.length](s); run(s, .2 + (i % 4) * .3, B, x => { if (!M.inLimits(x)) bad2++; }); } ok(bad2 === 0, '6 eye stalk: the same jumble, no joint ever past its limit');
  { const g = M.createStalk({ side: 1 }); M.stalkLookAt(g, { x: 0, y: 0, z: 0 }, { hold: 9, h: 5 }); run(g, 4); ok(g.j.ext.x <= SJ.ext[3] + .002 && g.j.ext.x > .8, '6 asked for more than its travel, a joint stops at its goal limit, short of the end stop (' + f(g.j.ext.x) + ' of ' + SJ.ext[3] + ')'); }
  /* a wild frame: one huge dt, and a silly dt */
  const w = M.createNeck(); M.neckFloor(w, M.floorAhead(B, 1)); M.step(w, 30, B); ok(M.inLimits(w), '6 one 30 s frame leaves it inside its limits'); const j0 = JSON.stringify(M.joints(w)); M.step(w, 0, B); M.step(w, -1, B); M.step(w, NaN, B); ok(JSON.stringify(M.joints(w)) === j0, '6 a frame of zero, negative or no time changes nothing');
  /* the stops themselves */
  const e = M.createNeck(); e.j.ext.x = 5; e.j.ext.v = 9; e.j.lean.x = -9; e.j.lean.v = -9; M.step(e, 1 / 120, B); ok(e.j.ext.x === NJ.ext[1] && e.j.ext.v <= 0 && e.j.lean.x === NJ.lean[0] && e.j.lean.v >= 0, '6 a joint past its stop is put on the stop and stops'); }

/* ---- 7 each neck act settles, and does what it says ---- */
{ const r = M.createNeck(); M.neckScan(r); const seen = { l: 0, r: 0, up: 0 }; run(r, 2.1, B, x => { const g = M.neckGaze(x); if (g.yaw > .9) seen.l = 1; if (g.yaw < -.9) seen.r = 1; seen.up = Math.max(seen.up, M.neckChain(x).head[1]); });
  ok(seen.l && seen.r, '7 scan: it looks to both sides'); ok(seen.up > .45, '7 scan: it unfolds tall first (head ' + f(seen.up) + ' over the mount)'); quiet(r, 6); ok(M.settled(r) && r.mood === 'rest' && near(M.neckChain(r).wrist[1], M.neckChain(M.createNeck()).wrist[1], .02), '7 scan: then it folds away and is still'); }
{ const r = M.createNeck(), p = { x: B.x + 2.2, y: B.y + .1, z: B.z + 1.0 }; M.neckPeer(r, p); run(r, 4); const h = M.neckHeadAt(r, B), g = M.neckGaze(r), wantYaw = M.wrap(Math.atan2(p.x - h.x, p.z - h.z) - B.yaw), wantP = Math.atan2(p.y - h.y, Math.hypot(p.x - h.x, p.z - h.z));
  ok(M.settled(r) && r.mood === 'peer', '7 peer: it settles on the piece and stays (' + r.mood + ')'); ok(near(g.yaw, wantYaw, .04) && near(g.pitch, wantP, .04), '7 peer: the face points at the piece (yaw ' + f(g.yaw) + ' for ' + f(wantYaw) + ', pitch ' + f(g.pitch) + ' for ' + f(wantP) + ')');
  const c = M.neckChain(r), toward = c.head[0] * Math.sin(wantYaw) + c.head[2] * Math.cos(wantYaw); ok(toward > .3, '7 peer: the arm leans in toward the piece (head ' + f(toward) + ' out from the mount)');
  { const far = M.createNeck(), nearp = M.createNeck(); M.neckPeer(far, { x: B.x + 4, y: B.y, z: B.z + 2 }); M.neckPeer(nearp, { x: B.x + .9, y: B.y, z: B.z + .5 }); run(far, 4); run(nearp, 4); ok(far.j.ext.x - nearp.j.ext.x > .4, '7 peer: the telescope reaches further for a far piece than for a near one (' + f(nearp.j.ext.x) + ' and ' + f(far.j.ext.x) + ')'); }
  M.track(r, { x: p.x, y: p.y, z: p.z - 2.5 }); run(r, 2); const g2 = M.neckGaze(r); ok(Math.abs(g2.yaw - g.yaw) > .3 && r.acts === 1, '7 peer: it follows the piece when the piece moves, without starting again'); M.rest(r); quiet(r, 5); ok(M.settled(r) && r.mood === 'rest', '7 rest: told to rest, it folds away'); }
{ /* look down at the floor in front of the wheel */
  { const q = M.createNeck(), c0 = M.neckChain(q).head; M.neckFloor(q, M.floorAhead(B0, 1.05)); run(q, .36, B0); const c1 = M.neckChain(q).head; ok(c1[1] - c0[1] > .1 && c1[2] - c0[2] < .12, '7 floor: first it rears up over its own socket (up ' + f(c1[1] - c0[1]) + ', forward only ' + f(c1[2] - c0[2]) + ' after 0.36 s), then it goes over'); run(q, 3.1, B0); ok(q.mood === 'floor' && M.neckGaze(q).pitch < -1.0, '7 floor: it is still looking down at the end of the act (pitch ' + f(M.neckGaze(q).pitch) + ' at 3.5 s)'); }
  const r = M.createNeck(), p = M.floorAhead(B0, 1.05); M.neckFloor(r, p); let minP = 9, maxFwd = -9, minY = 9, rose = -9, t = 0; const path = [];
  run(r, 2.3, B0, x => { t += 1 / 30; const g = M.neckGaze(x), c = M.neckChain(x); minP = Math.min(minP, g.pitch); maxFwd = Math.max(maxFwd, c.head[2]); minY = Math.min(minY, c.wrist[1]); if (t < .5) rose = Math.max(rose, c.head[1]); path.push(c.head); });
  const g = M.neckGaze(r), c = M.neckChain(r), h = M.neckHeadAt(r, B0), hit = h.z + (-h.y / Math.tan(g.pitch)) * (g.face[2] / Math.hypot(g.face[0], g.face[2])) * -1;
  ok(g.pitch < -1.0, '7 floor: the face points well below the horizon (pitch ' + f(g.pitch) + ' rad)'); ok(h.z > .66, '7 floor: the head is craned out forward, past the wheel (' + f(h.z) + ' ahead of the robot\'s middle; the wheel\'s front is at 0.65)');
  ok(c.wrist[1] > 0 && h.y - .08 > .6, '7 floor: the head stays above the wheel (its underside at ' + f(h.y - .08) + '; the wheel there is under 0.55)');
  { const dz = p.z - h.z, dy = p.y - h.y, want = Math.atan2(dy, Math.abs(dz)); ok(near(g.pitch, want, .06) && Math.abs(g.yaw) < .05, '7 floor: it is the spot on the floor it looks at (pitch ' + f(g.pitch) + ' for ' + f(want) + ')'); }
  ok(rose > M.neckChain(M.createNeck()).head[1] + .1, '7 floor: it rears up before it goes over (never a straight line to the pose)');
  { let bend = 0; const a = path[0], b = path[path.length - 1]; for (const q of path) { const tt = ((q[2] - a[2]) * (b[2] - a[2]) + (q[1] - a[1]) * (b[1] - a[1])) / ((b[2] - a[2]) ** 2 + (b[1] - a[1]) ** 2), dz = q[2] - (a[2] + tt * (b[2] - a[2])), dy = q[1] - (a[1] + tt * (b[1] - a[1])); bend = Math.max(bend, Math.hypot(dz, dy)); } ok(bend > .12, '7 floor: the head travels on an arc, ' + f(bend) + ' off the straight line'); }
  quiet(r, 8, B0); ok(M.settled(r) && r.mood === 'rest' && near(M.neckGaze(r).pitch, 0, .02), '7 floor: afterwards it folds away, level and still'); void hit; void minY; void maxFwd; void minP; }
{ const r = M.createNeck(), p = { x: B.x - 1.5, y: B.y, z: B.z + 1 }; M.neckPeer(r, p); run(r, 2); const d0 = Math.hypot(M.neckChain(r).head[0], M.neckChain(r).head[2]); M.neckRefused(r, p); { const q = JSON.parse(JSON.stringify(M.joints(r))); void q; } let roll = 0, back = 9, fwd = -9, early = 9, tt = 0; run(r, 2.4, B, x => { roll = Math.max(roll, Math.abs(x.j.roll.x)); tt += 1 / 30; const c = M.neckChain(x), d = Math.hypot(c.head[0], c.head[2]); back = Math.min(back, d); fwd = Math.max(fwd, d); if (tt < .7) early = Math.min(early, d); });
  ok(early < d0 - .15, '7 refused: FIRST it pulls back from the piece (from ' + f(d0) + ' out to ' + f(early) + ' within 0.7 s)');
  ok(roll > .3 && r.log.some(e => e.mood === 'puzzled'), '7 refused: it tilts its head (' + f(roll) + ' rad)'); ok(fwd - back > .25, '7 refused: it pulls back, then comes in close (' + f(back) + ' to ' + f(fwd) + ')'); quiet(r, 6); ok(M.settled(r) && r.mood === 'rest', '7 refused: then it settles'); }
{ const r = M.createNeck(); M.setCharge(r, .1); run(r, 6); const g = M.neckGaze(r); ok(r.low && r.mood === 'droop' && g.pitch < -.8 && M.settled(r), '7 low battery: the arm sags and the head hangs (pitch ' + f(g.pitch) + ')');
  M.neckScan(r); let up = -9; run(r, 2.5, B, x => { up = Math.max(up, M.neckChain(x).head[1]); }); ok(up < .3, '7 low battery: asked to scan it turns its head but does not get up (head at most ' + f(up) + ')');
  M.setCharge(r, .4); ok(r.low, '7 it stays low until the charge is back over half'); M.setCharge(r, .6); let top = -9; run(r, 1, B, x => { top = Math.max(top, M.neckChain(x).head[1]); }); ok(!r.low && top > .6 && r.log.some(e => e.mood === 'pop'), '7 charged: it pops up, the telescope right out (head ' + f(top) + ' over the mount)'); quiet(r, 6); ok(M.settled(r) && r.mood === 'rest', '7 and then folds away'); }
{ const r = M.createNeck({ seed: 5 }); let moved = 0; run(r, 40, B, x => { if (x.mood === 'idle') moved = Math.max(moved, Math.abs(M.neckGaze(x).yaw)); }); ok(r.glances >= 2 && moved > .3, '7 idle: with nothing to do it has a slow look round now and then (' + r.glances + ' in 40 s)');
  const a = M.createNeck({ seed: 5 }), b = M.createNeck({ seed: 5 }); run(a, 20); run(b, 20); ok(JSON.stringify(M.joints(a)) === JSON.stringify(M.joints(b)), '7 the same seed gives the same motion (no clock, no Math.random)'); }

/* ---- 8 it moves like an arm: the joints do not arrive together, and it overshoots ---- */
{ const r = M.createNeck(); M.neckLookAt(r, { x: B0.x + 3, y: 1, z: 0 }, { hold: 5 }); const first = {}; let t = 0, over = 0; run(r, 2.5, B0, x => { t += 1 / 30; const g = M.neckGaze(x); if (first.face === undefined && Math.abs(g.yaw - Math.PI / 2) < .2) first.face = t; if (first.sw === undefined && Math.abs(x.j.sw.x - Math.PI / 2) < .2) first.sw = t; over = Math.max(over, x.j.sw.x - x.j.sw.g); });
  ok(first.face !== undefined && first.sw !== undefined && first.face < first.sw - .04, '8 the head turns first and the arm swings round after it (face on target at ' + f(first.face) + ' s, swivel at ' + f(first.sw) + ' s)');
  ok(over > .03, '8 the swivel overshoots and comes back (by ' + f(over) + ' rad): lively, not a servo'); }
{ const r = M.createNeck(); M.neckScan(r); let lift = 0; const a = M.neckChain(r).head; run(r, .36, B0, x => { const c = M.neckChain(x).head; lift = Math.max(lift, Math.abs(c[2] - a[2])); }); ok(lift > .05, '8 unfolding swings the head through an arc (it moves ' + f(lift) + ' fore and aft as it rises): not a straight lift'); }

/* ---- 9 the eye stalks ---- */
{ const L = M.createStalk({ side: 1 }), R = M.createStalk({ side: -1 });
  ok(L.j.ext.x === 0 && R.j.ext.x === 0 && M.settled(L) && L.mood === 'rest', '9 a fresh stalk is down in its socket');
  M.stalkPop(L); let top = 0; run(L, 1, B, x => { top = Math.max(top, x.j.ext.x); }); ok(top > .85 && R.j.ext.x === 0 && R.acts === 0, '9 one stalk pops up (to ' + f(top) + '); the other, not asked, has not moved (independent)');
  M.stalkLookAt(L, { x: 0, y: 0, z: 0 }, { hold: 9 }); run(L, 2); ok(L.j.ext.x > .6, '9 it stays up while it has something to look at'); M.stalkRetract(L); quiet(L, 4); ok(L.j.ext.x < .02 && M.settled(L) && L.mood === 'rest', '9 retract: it goes back down into its socket'); }
{ const L = M.createStalk({ side: 1 }), R = M.createStalk({ side: -1 }); M.stalkScan(L); M.stalkScan(R); let diff = 0, opp = 0, sameT = 0; const dt = 1 / 30; for (let t = 0; t < 2.2; t += dt) { M.step(L, dt, B); M.step(R, dt, B); diff = Math.max(diff, Math.abs(L.j.sw.x - R.j.sw.x)); if (L.j.sw.x > .6 && R.j.sw.x < -.6) opp++; if (Math.abs(L.j.ext.x - R.j.ext.x) > .05) sameT++; }
  ok(opp > 3 && diff > 1.5, '9 scan: on the same order the two stalks look opposite ways (' + f(diff) + ' rad apart at most)'); ok(sameT > 2, '9 and they do not rise in step (one starts a moment later)'); quiet(L, 6); quiet(R, 6); ok(M.settled(L) && M.settled(R) && L.j.ext.x < .02, '9 scan: both settle, down again'); }
{ const L = M.createStalk({ side: 1 }), R = M.createStalk({ side: -1 }), BL = Object.assign({}, B, { mount: [.2, .5, .1] }), BR = Object.assign({}, B, { mount: [-.2, .5, .1] }), p = { x: B.x + 1.2, y: B.y + .2, z: B.z + .6 };
  M.stalkLookAt(L, p, { hold: 9 }); M.stalkLookAt(R, p, { hold: 9 }); run(L, 3, BL); run(R, 3, BR); const eL = M.stalkEyeAt(L, BL), eR = M.stalkEyeAt(R, BR), wL = M.wrap(Math.atan2(p.x - eL.x, p.z - eL.z) - B.yaw), wR = M.wrap(Math.atan2(p.x - eR.x, p.z - eR.z) - B.yaw);
  ok(near(M.stalkGaze(L).yaw, wL, .03) && near(M.stalkGaze(R).yaw, wR, .03), '9 look: each eye turns to the point from where IT stands (' + f(M.stalkGaze(L).yaw) + ' and ' + f(M.stalkGaze(R).yaw) + ')'); ok(Math.abs(wL - wR) > .05 && M.stalkGaze(L).pitch < 0, '9 look: so the two eyes converge on a near thing, and look down at it');
  ok(near(eL.y - B.y, (.5 + M.PARTS.eye_stalk.geo.SEAT + L.j.ext.x * M.PARTS.eye_stalk.geo.TRAVEL) * B.k, 1e-6), '9 the eye stands on the stalk: socket, seat, travel times the robot\'s scale');
  M.stalkRefused(L, p); M.stalkRefused(R, p); let gap = 0; const dt = 1 / 30; for (let t = 0; t < 1.6; t += dt) { M.step(L, dt, BL); M.step(R, dt, BR); if (t > .55 && t < .7) gap = Math.max(gap, Math.abs(L.j.ext.x - R.j.ext.x)); } ok(gap > .4, '9 refused: one ducks while the other cranes (' + f(gap) + ' apart)'); }
{ const L = M.createStalk({ side: 1 }); M.stalkPop(L); run(L, 2); M.setCharge(L, .1); run(L, 6); ok(L.low && L.j.ext.x < .2 && L.j.tilt.x < -.4 && M.settled(L), '9 low battery: the stalk sinks and the eye hangs'); M.setCharge(L, .7); let top = 0; run(L, 1.2, B, x => { top = Math.max(top, x.j.ext.x); }); ok(top > .8 && !L.low, '9 charged: it pops up');
  const a = M.createStalk({ side: 1 }), b = M.createStalk({ side: -1 }); let ta = -1, tb = -1, t = 0; const dt = 1 / 30; for (; t < 30; t += dt) { M.step(a, dt, B); M.step(b, dt, B); if (ta < 0 && a.mood === 'idle') ta = t; if (tb < 0 && b.mood === 'idle') tb = t; } ok(ta > 0 && tb > 0 && Math.abs(ta - tb) > .5, '9 idle: each stalk peeks out on its own clock (' + f(ta) + ' s and ' + f(tb) + ' s)'); }

/* ---- 11 stowed by default, and no headroom means nothing leaves stow ---- */
{ const r = M.createNeck(), s = M.createStalk({ side: 1 }); ok(M.stowed(r) && M.stowed(s) && r.room === true, '11 a new part is stowed, and assumes clear room until told');
  M.neckScan(r); run(r, 1); ok(!M.stowed(r), '11 with room, an act brings the neck out'); quiet(r, 6); ok(M.stowed(r), '11 and when the act is over it stows itself again');
  M.stalkScan(s); run(s, 1); ok(!M.stowed(s), '11 with room, an act brings the stalk up'); quiet(s, 6); ok(M.stowed(s), '11 and afterwards it is down again'); }
{ const r = M.createNeck({ seed: 3 }), rest = M.neckHeadAt(M.createNeck(), B), acts = [x => M.neckLookAt(x, { x: 30, y: 9, z: 20 }), x => M.neckPeer(x, { x: 10.2, y: 2, z: -3.2 }), x => M.neckScan(x), x => M.neckFloor(x, M.floorAhead(B, 1.05)), x => M.neckRefused(x, { x: 9, y: 2, z: -5 }), x => M.setCharge(x, .05), x => M.setCharge(x, .9), x => M.rest(x)];
  M.setHeadroom(r, false); let worst = 0, top = -9, turned = 0, nod = 0, steps = 0;
  for (let i = 0; i < 48; i++) { acts[(i * 5) % acts.length](r); run(r, .3 + (i % 4) * .4, B, x => { steps++; for (const k of ['sw', 'lean', 'elbow', 'ext']) worst = Math.max(worst, Math.abs(x.j[k].x - NJ[k][6])); const h = M.neckHeadAt(x, B), g = M.neckGaze(x); top = Math.max(top, h.y - rest.y); turned = Math.max(turned, Math.abs(g.yaw)); nod = Math.max(nod, Math.abs(g.pitch)); }); }
  ok(worst < 1e-9 && steps > 1000, '11 no headroom: through every neck act (' + steps + ' steps) the swivel, lean, elbow and telescope never leave stow (worst ' + worst.toExponential(1) + ')');
  ok(top < .02 * B.k, '11 no headroom: the head never rises above its stowed place (at most ' + f(top) + ' m)'); ok(turned > .6 && nod < .6, '11 no headroom: it still turns its head to look (' + f(turned) + ' rad), a low look with a small nod (asked 0.35 at most, ' + f(nod) + ' with the spring\'s overshoot)');
  M.setHeadroom(r, true); M.setCharge(r, .9); M.neckScan(r); run(r, 1); ok(!M.stowed(r), '11 room again: the next act comes out');
  M.setHeadroom(r, false); run(r, 2.2); ok(M.stowed(r), '11 the room goes while it is out: it folds away within 2.2 s'); }
{ const s = M.createStalk({ side: -1 }), acts = [x => M.stalkPop(x), x => M.stalkLookAt(x, { x: -40, y: 30, z: 9 }), x => M.stalkScan(x), x => M.stalkRefused(x, { x: 10, y: -9, z: -4.2 }), x => M.setCharge(x, .05), x => M.setCharge(x, .9), x => M.stalkPeer(x, { x: 10.1, y: 0, z: -4 })];
  M.setHeadroom(s, false); let up = 0, turned = 0; for (let i = 0; i < 40; i++) { acts[(i * 3) % acts.length](s); run(s, .3 + (i % 4) * .4, B, x => { up = Math.max(up, x.j.ext.x); turned = Math.max(turned, Math.abs(x.j.sw.x)); }); }
  ok(up < 1e-9, '11 no headroom: through every stalk act the stalk never leaves its socket (' + up.toExponential(1) + ')'); ok(turned > .6, '11 no headroom: the eye still turns in its socket'); let idleUp = 0; M.rest(s); run(s, 40, B, x => { idleUp = Math.max(idleUp, x.j.ext.x); }); ok(idleUp < 1e-9 && s.glances > 0, '11 no headroom: the idle peek does not come up either'); }

/* ---- 12 the camera head and its eye ---- */
{ const r = M.createCamera({ seed: 9 }); r.idleAt = 1e9; ok(M.stowed(r) && r.j.h.x === 0 && r.mood === 'rest', '12 a new camera head is stowed: the pole right down');
  let exMin = 9, exMax = -9, eyMin = 9, eyMax = -9, lidMax = 0, hMax = 0, yawMax = 0, bad = 0; run(r, 8, B, x => { exMin = Math.min(exMin, x.j.ex.x); exMax = Math.max(exMax, x.j.ex.x); eyMin = Math.min(eyMin, x.j.ey.x); eyMax = Math.max(eyMax, x.j.ey.x); lidMax = Math.max(lidMax, x.j.lid.x); hMax = Math.max(hMax, x.j.h.x); yawMax = Math.max(yawMax, Math.abs(x.j.yaw.x)); if (!M.inLimits(x)) bad++; });
  ok(exMax - exMin > .5 && eyMax - eyMin > .25, '12 doing nothing, the pupil glances about on its own (across ' + f(exMin) + ' to ' + f(exMax) + ', up and down ' + f(eyMin) + ' to ' + f(eyMax) + ')'); ok(hMax < 1e-9 && yawMax < 1e-9, '12 while the pole and the box do not move at all: the eye is independent of them');
  ok(lidMax > .8 && r.blinks >= 1 && r.j.lid.x < .3, '12 it blinks (' + r.blinks + ' in 8 s) and opens again'); { let uns = 0; run(r, 6, B, x => { if (!M.settled(x)) uns++; }); ok(bad === 0 && uns === 0, '12 the eye stays inside the lens, and a glancing eye does not count as the head moving (' + uns + ' unsettled steps in 6 s)'); }
  { const q = M.createCamera({ seed: 5 }); let h = 0, yw = 0; run(q, 40, B, x => { h = Math.max(h, x.j.h.x); yw = Math.max(yw, Math.abs(x.j.yaw.x)); }); ok(q.glances >= 2 && yw > .3 && h < 1e-9, '12 idle: now and then the box has a look round (' + q.glances + ' in 40 s), with the pole still right down'); } }
{ const r = M.createCamera({ seed: 9 }), p = { x: B.x + 2.5, y: B.y + .3, z: B.z - 1.5 }; M.camLookAt(r, p, { hold: 9 }); let tEye = -1, tBox = -1, t = 0; const want = () => { const h = M.camHeadAt(r, B); return M.wrap(Math.atan2(p.x - h.x, p.z - h.z) - B.yaw); };
  run(r, 2.5, B, x => { t += 1 / 30; const w = want(), g = M.camGaze(x); if (tEye < 0 && Math.abs(M.wrap(g.yaw - w)) < .15) tEye = t; if (tBox < 0 && Math.abs(M.wrap(g.boxYaw - w)) < .15) tBox = t; });
  ok(tEye > 0 && tBox > 0 && tEye < tBox, '12 look: the eye gets to the thing before the box does (' + f(tEye) + ' s, then ' + f(tBox) + ' s)'); ok(r.j.h.x > .3 && !M.stowed(r), '12 look: the pole comes up for it'); const g = M.camGaze(r); ok(near(M.wrap(g.boxYaw - want()), 0, .05) && Math.abs(r.j.ex.x) < .25, '12 look: then the box is on it and the pupil is back near the middle');
  M.rest(r); quiet(r, 5); ok(M.stowed(r) && r.mood === 'rest', '12 afterwards the pole goes right down again'); }
{ const r = M.createCamera({ seed: 4 }); M.setHeadroom(r, false); let up = 0, turned = 0; const acts = [x => M.camScan(x), x => M.camPeer(x, { x: 12, y: 2, z: -3 }), x => M.camRefused(x, { x: 9, y: 2, z: -5 }), x => M.camLookAt(x, { x: 0, y: 30, z: 0 }), x => M.setCharge(x, .05), x => M.setCharge(x, .9)];
  for (let i = 0; i < 36; i++) { acts[(i * 5) % acts.length](r); run(r, .4 + (i % 3) * .5, B, x => { up = Math.max(up, x.j.h.x); turned = Math.max(turned, Math.abs(x.j.yaw.x)); }); } ok(up < 1e-9 && turned > .6, '12 no headroom: through every act the pole never comes up (' + up.toExponential(1) + '); the box still turns');
  const lo = M.createCamera(); M.setCharge(lo, .1); run(lo, 2); let shut = 0, all = 0; run(lo, 3, B, x => { all++; if (x.j.lid.x > .45) shut++; }); ok(shut > all * .9 && lo.j.pitch.x < -.6 && lo.j.h.x < .01, '12 low battery: the box hangs and the lid is half shut'); M.setCharge(lo, .8); let top = 0; run(lo, 1, B, x => { top = Math.max(top, x.j.h.x); }); ok(top > .8, '12 charged: it pops up');
  const a = M.createCamera({ seed: 2 }), b = M.createCamera({ seed: 2 }); run(a, 9); run(b, 9); ok(JSON.stringify(M.joints(a)) === JSON.stringify(M.joints(b)), '12 the same seed gives the same glances (no clock, no Math.random)'); }

/* ---- 10 nothing fitted means nothing to draw ---- */
{ const S = M.fitState(); M.addRobot(S, 'r1', 'roller'); M.addRobot(S, 'r2', 'crab'); const drawn = Object.keys(S).reduce((a, id) => a + M.fittedOf(S, id).length, 0);
  ok(drawn === 0 && M.fromFlag(undefined).length === 0, '10 nothing fitted: the fit list is empty for every robot, so the page has no part to build (zero extra nodes)');
  ok(M.mountOf('roller', 'head').carries === 'head' && !M.mountOf('crab', 'shell_l').carries, '10 the standard eyes are the robot\'s own head: the head mount only says what rides on a part if one is fitted'); }

console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ')'); process.exit(fails ? 1 : 0);
