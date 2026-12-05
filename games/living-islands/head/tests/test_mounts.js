// Tests for the modular mounts, the neck arm and the eye stalks, the pure model (head/mounts_model.js).
// Run: node head/tests/test_mounts.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const M = require('../mounts_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? .03 : e), f = v => (+v).toFixed(3);
const B = { x: 10, y: 2, z: -4, yaw: .4, k: 1.5, mount: [0, .855, .01] }, B0 = { x: 0, y: 0, z: 0, yaw: 0, k: 1, mount: [0, .855, .01] };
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
  ok(L.length === 2 && L.some(p => p.id === 'neck_arm') && L.some(p => p.id === 'eye_stalk'), '2 two parts are exported: neck arm, eye stalk');
  ok(L.every(p => p.name && p.size === 'small' && p.price > 0 && p.proposal === true), '2 each has a name, a mount size and a PROPOSAL price (' + L.map(p => p.name + ' ' + p.price).join(', ') + ')');
  ok(L.every(p => words(p.text) <= 12 && words(p.text) >= 3), '2 each catalogue line is at most 12 words (' + L.map(p => words(p.text)).join(', ') + ')');
  ok(L.find(p => p.id === 'neck_arm').joints.map(j => j.id).join() === 'sw,lean,elbow,ext,wrist,turn,roll', '2 the neck arm lists its joints: swivel, lean, elbow, telescopic, wrist nod, turn, tilt');
  ok(L.find(p => p.id === 'eye_stalk').joints.map(j => j.id).join() === 'ext,sw,tilt' && L.every(p => p.joints.every(j => j.min < j.max)), '2 the eye stalk lists extend, swivel, nod; every joint has limits');
  ok(M.PARTS.neck_arm.price === 160 && M.PARTS.eye_stalk.price === 60, '2 the proposal prices are 160 and 60'); }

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
  const S = M.fitState(); M.addRobot(S, 'r', 'roller'); M.addRobot(S, 'c', 'crab'); ok(M.fromFlag('neck,stalks').every(x => M.fit(S, x.kind === 'roller' ? 'r' : 'c', x.mount, x.part).ok), '4 every fit of the flag passes the fit rule'); }

/* ---- 5 the neck arm at rest: folded small, head level, over the mount ---- */
{ const r = M.createNeck(), c = M.neckChain(r), g = M.neckGaze(r), G = M.PARTS.neck_arm.geo;
  ok(r.mood === 'rest' && M.settled(r) && M.inLimits(r), '5 a fresh neck arm is at rest, still and inside its limits');
  ok(near(g.pitch, 0, .01) && near(g.yaw, 0, .01), '5 at rest the face is level and forward (pitch ' + f(g.pitch) + ')');
  ok(Math.abs(c.wrist[2]) < .05 && c.wrist[1] > 0 && c.wrist[1] < .12, '5 folded: the wrist is back over the mount and under 0.12 above it (z ' + f(c.wrist[2]) + ', y ' + f(c.wrist[1]) + ')');
  ok(c.elbow[2] < -.2 && c.elbow[1] < .1, '5 folded: the elbow lies back behind the mount (z ' + f(c.elbow[2]) + ')');
  ok(near(Math.hypot(c.elbow[1], c.elbow[2]), G.L1, 1e-9) && near(Math.hypot(c.wrist[1] - c.elbow[1], c.wrist[2] - c.elbow[2]), G.L2, 1e-9), '5 the links keep their lengths');
  run(r, 3); ok(M.settled(r) && near(M.neckGaze(r).pitch, 0, .01) && r.acts === 0, '5 left alone for 3 s it has not moved'); }

/* ---- 6 limits are never exceeded, whatever is asked ---- */
{ let bad = 0, steps = 0; const acts = [r => M.neckLookAt(r, { x: 30, y: 9, z: 20 }), r => M.neckPeer(r, { x: 10.2, y: 2, z: -3.2 }), r => M.neckScan(r), r => M.neckFloor(r, M.floorAhead(B, 1.05)), r => M.neckRefused(r, { x: 9, y: 2, z: -5 }), r => M.setCharge(r, .05), r => M.setCharge(r, .9), r => M.neckLookAt(r, { x: 10, y: -30, z: -4.01 }), r => M.neckLookAt(r, { x: 10, y: 60, z: -4.3 }), r => M.rest(r)];
  const r = M.createNeck({ seed: 3 }); for (let i = 0; i < 60; i++) { acts[(i * 7) % acts.length](r); run(r, .2 + (i % 5) * .35, B, x => { steps++; if (!M.inLimits(x)) bad++; }); }
  ok(bad === 0 && steps > 1000, '6 neck arm: ' + steps + ' steps through every act in a jumble, no joint ever past its limit');
  let bad2 = 0; const s = M.createStalk({ side: 1 }), sa = [x => M.stalkPop(x), x => M.stalkLookAt(x, { x: -40, y: 30, z: 9 }), x => M.stalkScan(x), x => M.stalkRefused(x, { x: 10, y: -9, z: -4.2 }), x => M.setCharge(x, .05), x => M.setCharge(x, .9), x => M.stalkPeer(x, { x: 10.1, y: 0, z: -4 }), x => M.stalkRetract(x)];
  for (let i = 0; i < 60; i++) { sa[(i * 5) % sa.length](s); run(s, .2 + (i % 4) * .3, B, x => { if (!M.inLimits(x)) bad2++; }); } ok(bad2 === 0, '6 eye stalk: the same jumble, no joint ever past its limit');
  /* a wild frame: one huge dt, and a silly dt */
  const w = M.createNeck(); M.neckFloor(w, M.floorAhead(B, 1)); M.step(w, 30, B); ok(M.inLimits(w), '6 one 30 s frame leaves it inside its limits'); const j0 = JSON.stringify(M.joints(w)); M.step(w, 0, B); M.step(w, -1, B); M.step(w, NaN, B); ok(JSON.stringify(M.joints(w)) === j0, '6 a frame of zero, negative or no time changes nothing');
  /* the stops themselves */
  const e = M.createNeck(); e.j.ext.x = 5; e.j.ext.v = 9; e.j.lean.x = -9; e.j.lean.v = -9; M.step(e, 1 / 120, B); ok(e.j.ext.x === NJ.ext[1] && e.j.ext.v <= 0 && e.j.lean.x === NJ.lean[0] && e.j.lean.v >= 0, '6 a joint past its stop is put on the stop and stops'); }

/* ---- 7 each neck act settles, and does what it says ---- */
{ const r = M.createNeck(); M.neckScan(r); const seen = { l: 0, r: 0, up: 0 }; run(r, 2.1, B, x => { const g = M.neckGaze(x); if (g.yaw > .9) seen.l = 1; if (g.yaw < -.9) seen.r = 1; seen.up = Math.max(seen.up, M.neckChain(x).head[1]); });
  ok(seen.l && seen.r, '7 scan: it looks to both sides'); ok(seen.up > .4, '7 scan: it unfolds tall first (head ' + f(seen.up) + ' over the mount)'); quiet(r, 6); ok(M.settled(r) && r.mood === 'rest' && near(M.neckChain(r).wrist[1], M.neckChain(M.createNeck()).wrist[1], .02), '7 scan: then it folds away and is still'); }
{ const r = M.createNeck(), p = { x: B.x + 2.2, y: B.y + .1, z: B.z + 1.0 }; M.neckPeer(r, p); run(r, 4); const h = M.neckHeadAt(r, B), g = M.neckGaze(r), wantYaw = M.wrap(Math.atan2(p.x - h.x, p.z - h.z) - B.yaw), wantP = Math.atan2(p.y - h.y, Math.hypot(p.x - h.x, p.z - h.z));
  ok(M.settled(r) && r.mood === 'peer', '7 peer: it settles on the piece and stays (' + r.mood + ')'); ok(near(g.yaw, wantYaw, .04) && near(g.pitch, wantP, .04), '7 peer: the face points at the piece (yaw ' + f(g.yaw) + ' for ' + f(wantYaw) + ', pitch ' + f(g.pitch) + ' for ' + f(wantP) + ')');
  const c = M.neckChain(r), toward = c.head[0] * Math.sin(wantYaw) + c.head[2] * Math.cos(wantYaw); ok(toward > .3, '7 peer: the arm leans in toward the piece (head ' + f(toward) + ' out from the mount)');
  M.track(r, { x: p.x, y: p.y, z: p.z - 2.5 }); run(r, 2); const g2 = M.neckGaze(r); ok(Math.abs(g2.yaw - g.yaw) > .3 && r.acts === 1, '7 peer: it follows the piece when the piece moves, without starting again'); M.rest(r); quiet(r, 5); ok(M.settled(r) && r.mood === 'rest', '7 rest: told to rest, it folds away'); }
{ /* look down at the floor in front of the wheel */
  const r = M.createNeck(), p = M.floorAhead(B0, 1.05); M.neckFloor(r, p); let minP = 9, maxFwd = -9, minY = 9, rose = -9, t = 0; const path = [];
  run(r, 2.3, B0, x => { t += 1 / 30; const g = M.neckGaze(x), c = M.neckChain(x); minP = Math.min(minP, g.pitch); maxFwd = Math.max(maxFwd, c.head[2]); minY = Math.min(minY, c.wrist[1]); if (t < .5) rose = Math.max(rose, c.head[1]); path.push(c.head); });
  const g = M.neckGaze(r), c = M.neckChain(r), h = M.neckHeadAt(r, B0), hit = h.z + (-h.y / Math.tan(g.pitch)) * (g.face[2] / Math.hypot(g.face[0], g.face[2])) * -1;
  ok(g.pitch < -1.0, '7 floor: the face points well below the horizon (pitch ' + f(g.pitch) + ' rad)'); ok(c.head[2] > .6, '7 floor: the head is craned out forward, past the wheel (' + f(c.head[2]) + ' ahead of the mount; the wheel\'s front is at 0.64)');
  ok(c.wrist[1] > -.05, '7 floor: the wrist stays above the wheel (y ' + f(c.wrist[1]) + ' against the mount)');
  { const dz = p.z - h.z, dy = p.y - h.y, want = Math.atan2(dy, Math.abs(dz)); ok(near(g.pitch, want, .06) && Math.abs(g.yaw) < .05, '7 floor: it is the spot on the floor it looks at (pitch ' + f(g.pitch) + ' for ' + f(want) + ')'); }
  ok(rose > M.neckChain(M.createNeck()).head[1] + .1, '7 floor: it rears up before it goes over (never a straight line to the pose)');
  { let bend = 0; const a = path[0], b = path[path.length - 1]; for (const q of path) { const tt = ((q[2] - a[2]) * (b[2] - a[2]) + (q[1] - a[1]) * (b[1] - a[1])) / ((b[2] - a[2]) ** 2 + (b[1] - a[1]) ** 2), dz = q[2] - (a[2] + tt * (b[2] - a[2])), dy = q[1] - (a[1] + tt * (b[1] - a[1])); bend = Math.max(bend, Math.hypot(dz, dy)); } ok(bend > .12, '7 floor: the head travels on an arc, ' + f(bend) + ' off the straight line'); }
  quiet(r, 8, B0); ok(M.settled(r) && r.mood === 'rest' && near(M.neckGaze(r).pitch, 0, .02), '7 floor: afterwards it folds away, level and still'); void hit; void minY; void maxFwd; void minP; }
{ const r = M.createNeck(), p = { x: B.x - 1.5, y: B.y, z: B.z + 1 }; M.neckPeer(r, p); run(r, 2); M.neckRefused(r, p); let roll = 0, back = 9, fwd = -9; run(r, 2.4, B, x => { roll = Math.max(roll, Math.abs(x.j.roll.x)); const c = M.neckChain(x), d = Math.hypot(c.head[0], c.head[2]); back = Math.min(back, d); fwd = Math.max(fwd, d); });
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
  M.stalkRefused(L, p); M.stalkRefused(R, p); let gap = 0; const dt = 1 / 30; for (let t = 0; t < 1.6; t += dt) { M.step(L, dt, BL); M.step(R, dt, BR); gap = Math.max(gap, Math.abs(L.j.ext.x - R.j.ext.x)); } ok(gap > .4, '9 refused: one ducks while the other cranes (' + f(gap) + ' apart)'); }
{ const L = M.createStalk({ side: 1 }); M.stalkPop(L); run(L, 2); M.setCharge(L, .1); run(L, 6); ok(L.low && L.j.ext.x < .2 && L.j.tilt.x < -.4 && M.settled(L), '9 low battery: the stalk sinks and the eye hangs'); M.setCharge(L, .7); let top = 0; run(L, 1.2, B, x => { top = Math.max(top, x.j.ext.x); }); ok(top > .8 && !L.low, '9 charged: it pops up');
  const a = M.createStalk({ side: 1 }), b = M.createStalk({ side: -1 }); let ta = -1, tb = -1, t = 0; const dt = 1 / 30; for (; t < 30; t += dt) { M.step(a, dt, B); M.step(b, dt, B); if (ta < 0 && a.mood === 'idle') ta = t; if (tb < 0 && b.mood === 'idle') tb = t; } ok(ta > 0 && tb > 0 && Math.abs(ta - tb) > .5, '9 idle: each stalk peeks out on its own clock (' + f(ta) + ' s and ' + f(tb) + ' s)'); }

/* ---- 10 nothing fitted means nothing to draw ---- */
{ const S = M.fitState(); M.addRobot(S, 'r1', 'roller'); M.addRobot(S, 'r2', 'crab'); const drawn = Object.keys(S).reduce((a, id) => a + M.fittedOf(S, id).length, 0);
  ok(drawn === 0 && M.fromFlag(undefined).length === 0, '10 nothing fitted: the fit list is empty for every robot, so the page has no part to build (zero extra nodes)');
  ok(M.mountOf('roller', 'head').carries === 'head' && !M.mountOf('crab', 'shell_l').carries, '10 the standard eyes are the robot\'s own head: the head mount only says what rides on a part if one is fitted'); }

console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS (' + n + ')'); process.exit(fails ? 1 : 0);
