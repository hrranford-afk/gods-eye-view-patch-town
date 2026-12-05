// Locked test for mover/mover.js (the one authority for where a robot body may be, and the one power rule). Pure.
// Prints PASS: lines; exits 1 with a plain FAIL: line on the first failure. Do not edit to make a broken version pass.
const MV = require('../mover.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.stack || e)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function pass(m) { console.log('PASS: ' + m); }
const hyp = Math.hypot;
// the drawn half sizes measured on the page (metres): family, roller, crab with its claws
const KINDS = { family: { across: .79, along: 1.17 }, roller: { across: .73, along: 1.58 }, crab: { across: 1.43, along: 1.24 }, pontoon: { across: .8, along: 1.2, wade: .5 } };
// a beach: the ground falls to the east, the sea is at 0; a hut at the origin, a bay shed with its door to the north
let SEA = 0, SCALE = 1;
const solids = [{ x: 0, z: 0, r: 2, kind: 'hut', name: 'the hut' }, { x: -10, z: 0, r: .95, kind: 'bay', name: 'a bay shed', lane: { x: -10, z: 2.5 } }, { x: -12, z: 0, r: .95, kind: 'bay', name: 'a bay shed', lane: { x: -12, z: 2.5 } }];
const world = () => MV.create({ H: (x, z) => 2 - (x - 10) * .2, sea: () => SEA, solids: () => solids, kinds: KINDS, scale: () => SCALE });   // H = 0.3 (the dry line) at x = 18.5, 0 at x = 20
const M = world();

// ---- footprints: one per kind, not one number ----
{ const f = M.kind('family'), r = M.kind('roller'), c = M.kind('crab'), d = M.kind(undefined);
  check(f.r === .79 && r.r === .73 && c.r === 1.24, 'each kind has its own travel width (family .79, roller .73, crab 1.24), got ' + [f.r, r.r, c.r]);
  check(f.along === 1.17 && r.along === 1.58 && c.across === 1.43, 'the full drawn half sizes are kept');
  check(d.r === 0 && d.body === .65, 'a robot with no kind is a point with the old 0.65 m body');
  SCALE = 1.25; check(Math.abs(M.kind('family').r - .9875) < 1e-9 && M.kind(undefined).r === 0, 'a page that draws the robots 1.25 times larger has footprints 1.25 times larger'); SCALE = 1;
  let threw = null; try { MV.create({ kinds: { bad: { across: 1 } } }); } catch (e) { threw = e.message; } check(threw && /across and along/.test(threw), 'a kind without both half sizes is refused');
  pass('footprints: one per robot kind, scaled with the drawn robot'); }

// ---- solids: a wall for the disc of each kind ----
{ check(M.why('family', 2.78, 0).code === 'solid' && M.why('family', 2.78, 0).name === 'the hut', 'a family robot 2.78 m from the middle of a 2 m hut touches it, and the rule names the hut');
  check(M.ok('family', 2.80, 0), 'a family robot 2.80 m from it is clear');
  check(!M.ok('crab', 3.2, 0) && M.ok('crab', 3.25, 0), 'the crab needs 3.24 m from the same hut');
  check(M.ok(undefined, 2.01, 0) && !M.ok(undefined, 1.99, 0), 'a point body stops at the wall itself');
  check(!M.ok('family', NaN, 0) && M.why('family', NaN, 0).name === 'nowhere', 'a place that is not a number is nowhere');
  pass('solids: the hut is a wall at each kind\'s own width'); }

// ---- the sea is a wall ----
{ check(M.ok('family', 17.5, 30) && !M.ok('family', 18.6, 30), 'ground lower than 0.3 m over the sea is a wall for the centre');
  check(!M.ok('family', 17.9, 30) && M.why('family', 17.9, 30).code === 'sea', 'and for the rim of the body: a family robot whose centre is dry but whose side is in the wash is refused, named the sea');
  check(M.ok(undefined, 18.4, 30) && !M.ok(undefined, 18.6, 30), 'a point body may stand right at the dry line and not beyond it');
  check(M.ok('pontoon', 20.0, 30) && !M.ok('pontoon', 21.5, 30), 'a kind that may wade 0.5 m goes that deep and no deeper');
  SEA = 1; check(!M.ok('family', 13.2, 30) && M.ok('family', 8, 30), 'when the tide rises the wall moves up the beach'); SEA = 0;
  const s0 = M.sig(); SEA = .005; check(M.sig() === s0, 'a ripple (half a centimetre) is not a change'); SEA = .1; check(M.sig() !== s0, 'the tide moving 10 cm is a change worth another look'); SEA = 0; solids.push({ x: 99, z: 99, r: 1 }); check(M.sig() !== s0, 'so is a new solid'); solids.pop();
  pass('water: the sea, and water deeper than a robot may wade, is a wall'); }

// ---- the bay sheds: by the door lane only ----
{ check(M.ok('crab', -10, 0) && M.ok('crab', -10, 2.5) && M.ok('crab', -10, 3.5), 'a robot in its bay and along its door lane is clear of every shed (the crab is wider than the sheds stand apart)');
  check(!M.ok('family', -8.4, 0) && M.why('family', -8.4, 0).name === 'a bay shed', 'beside the shed, off the lane, the shed is a wall');
  pass('bays: entered and left by the door lane'); }

// ---- the full rectangle where a robot stops to work ----
{ check(M.why('roller', 2.8, 0) === null, 'the roller\'s travel disc is clear 2.8 m from the hut');
  check(M.poseWhy('roller', 2.8, 0, Math.PI / 2) && M.poseWhy('roller', 2.8, 0, Math.PI / 2).name === 'the hut', 'but standing nose-on to the hut its drawn length (1.58 m) is in the wall');
  check(M.poseWhy('roller', 2.8, 0, 0) === null, 'broadside on, it is clear');
  check(M.poseWhy('crab', 3.3, 0, 0) && M.poseWhy('crab', 3.3, 0, Math.PI / 2) === null, 'the crab is wider than long: sideways to the hut its claws are in the wall, head-on it is clear');
  const d = M.poseDiscs('roller', 0, 0, 0); check(d.length >= 3 && Math.abs(Math.max(...d.map(q => q.z + q.r)) - 1.58) < 1e-9, 'the discs reach exactly the drawn length');
  pass('pose: the whole drawn rectangle is tested at a working place'); }

// ---- step: the one way a body moves ----
{ const b = { id: 'a', kind: 'family', x: 6, z: 0 }; let moved = 0, n = 0, last = null;
  while (n++ < 400) { const s = M.step(b, 0, 0, .08); if (!s.moved) { last = s.why; break; } moved += s.moved; }
  check(b.x >= 2.79 - 1e-9 && b.x < 2.82 && last && last.name === 'the hut', 'walking straight at the hut it stops at the wall (x = ' + b.x.toFixed(3) + ') and the refusal names the hut');
  const s1 = M.step(b, 6, 0, .08); check(s1.moved > 0 && b.x > 2.8, 'it may walk away again');
  const c = { id: 'c', kind: 'family', x: 17.6, z: 30 }; for (let i = 0; i < 100; i++) M.step(c, 25, 30, .08);
  check(M.ok('family', c.x, c.z) && c.x < 17.75, 'walking at the sea it stops on dry ground (x = ' + c.x.toFixed(2) + ')');
  check(M.step(c, 25, 30, .08).why.code === 'sea', 'and the refusal names the sea');
  // the tide has risen over a robot: it may step out, never further in
  SEA = .5; const w = { id: 'w', kind: 'family', x: 16.5, z: 30 }; check(!M.ok('family', w.x, w.z), 'the tide rose over a standing robot');
  check(M.step(w, 25, 30, .1).moved === 0 && w.x === 16.5, 'it may not step further in'); check(M.step(w, 0, 30, .1).moved > 0 && w.x < 16.5, 'it may step out, uphill'); SEA = 0;
  // inside a solid (a site was staked round it): out only
  const k = { id: 'k', kind: 'family', x: 2.2, z: 0 }; check(M.step(k, 0, 0, .1).moved === 0 && M.step(k, 9, 0, .1).moved > 0, 'a robot a site closed round steps out, never in');
  check(M.step({ kind: 'family', x: NaN, z: 0 }, 1, 1, .1).moved === 0 && M.step(b, NaN, 0, .1).moved === 0, 'a move with a bad number does nothing');
  const far = { id: 'f', kind: 'family', x: -30, z: 30 }; const s = M.step(far, -20, 30, .25); check(Math.abs(s.moved - .25) < 1e-12 && Math.abs(far.x + 29.75) < 1e-12, 'a step is never longer than asked');
  pass('step: stops at the wall and at the sea, lets a caught robot out, never jumps'); }

// ---- other robots: never closer than the two bodies ----
{ const a = { id: 'a', kind: 'family', x: -30, z: 40 }, o = { id: 'o', kind: 'crab', x: -26, z: 40 }, need = M.kind('family').body + M.kind('crab').body;
  for (let i = 0; i < 100; i++) M.step(a, -26, 40, .08, [a, o]);
  check(hyp(a.x - o.x, a.z - o.z) >= need - 1e-6 && hyp(a.x - o.x, a.z - o.z) < need + .1, 'it stops ' + need.toFixed(2) + ' m from the crab (two body radii), got ' + hyp(a.x - o.x, a.z - o.z).toFixed(3));
  check(M.step(a, -26, 40, .08, [a, o]).why.code === 'robot' && M.step(a, -26, 40, .08, [a, o]).why.name === 'o', 'and the refusal names that robot');
  const t = { id: 't', kind: 'family', x: -27, z: 40 }; check(M.step(t, -40, 40, .1, [t, o]).moved > 0, 'two bodies already too close may always move apart');
  check(M.touching(a, -26.5, 40, [a, o]) === o && M.touching(a, -40, 40, [a, o]) === null, 'touching() names the body in the way');
  pass('robots: a body keeps off every other body by both their drawn sizes'); }

// ---- working spots: legal by construction, or a named refusal ----
{ const tgt = { x: 3.2, z: 0 };   // a piece lying 1.2 m from the hut wall
  const s = M.spot('roller', tgt, 1.37, { turn: Math.PI / 2, hint: { x: 0, z: 0 } });   // the hint is the worst side: inside the hut
  check(!s.refuse && M.poseWhy('roller', s.x, s.z, s.yaw) === null, 'the place chosen for the roller is legal for its whole rectangle');
  check(Math.abs(hyp(s.x - tgt.x, s.z - tgt.z) - 1.37) < 1e-9, 'it is at the arm\'s own distance from the piece');
  const side = Math.atan2(tgt.x - s.x, tgt.z - s.z) - s.yaw; check(Math.abs(Math.sin(side) - 1) < 1e-9, 'its working side (a quarter turn from ahead) faces the piece');
  const h = M.spot('family', { x: -30, z: 30 }, 1.2, { hint: { x: -30, z: 20 } }); check(Math.abs(h.x + 30) < 1e-9 && Math.abs(h.z - 28.8) < 1e-9, 'on open ground the place nearest the hint is taken');
  const no = M.spot('crab', { x: 0, z: 0 }, 1.0, {}); check(no.refuse && /the hut is in the way/.test(no.refuse), 'a thing in the middle of the hut has no place to stand at it: refused in words that name the hut ("' + no.refuse + '")');
  const wet = M.spot('family', { x: 22, z: 30 }, 1.2, {}); check(wet.refuse && /the sea is in the way/.test(wet.refuse), 'a piece out in the sea is refused, naming the sea');
  const cut = M.spot('family', { x: -30, z: 30 }, 1.2, { ok: () => false }); check(cut.refuse && /no open way/.test(cut.refuse), 'legal places that the caller cannot get to are refused as: no open way');
  let asked = 0; const pick = M.spot('family', { x: -30, z: 30 }, 1.2, { ok: (x, z) => { asked++; return asked === 3; } }); check(!pick.refuse && asked === 3, 'the caller\'s own test picks among the legal places');
  for (const k of ['family', 'roller', 'crab']) for (let a = 0; a < 12; a++) { const t2 = { x: Math.sin(a) * 4.4, z: Math.cos(a) * 4.4 }, q = M.spot(k, t2, 1.3, { turn: k === 'family' ? .35 : Math.PI / 2, hint: { x: 0, z: 0 } }); check(q.refuse || M.poseWhy(k, q.x, q.z, q.yaw) === null, 'every place handed out is legal (' + k + ')'); }
  check(M.spot('family', null, 1).refuse && M.spot('family', { x: -30, z: 30 }, -1).refuse === 'there is no such place', 'bad input is refused');
  pass('spots: a working place is legal by construction or refused by name'); }

// ---- the power rule: one for every robot ----
{ const P = MV.POWER;
  check(MV.power(.9) === 'work' && MV.power(P.LOW) === 'work' && MV.power(P.LOW - .01) === 'low', 'above LOW it works; below LOW it is low');
  check(MV.power(P.FLOOR - .001) === 'stop' && MV.power(0) === 'stop' && MV.power(NaN) === 'stop', 'below FLOOR it stops where it is: it never runs to 0');
  check(MV.power(.2, { sunning: true }) === 'sun' && MV.power(P.RESUME - .01, { sunning: true }) === 'sun' && MV.power(P.RESUME, { sunning: true }) === 'work', 'charging in the sun it stays until RESUME, then works again');
  check(P.FLOOR > 0 && P.LOW > P.FLOOR && P.RESUME > P.LOW, 'the levels are in order: 0 < FLOOR < LOW < RESUME');
  check(MV.sunRate(1, true) === P.SUN && MV.sunRate(1, false) === 0 && MV.sunRate(0, true) === 0 && MV.sunRate(2, true) === 2 * P.SUN && MV.sunRate(undefined, true) === P.SUN, 'the panel charges in daylight only; a broken panel (0) gives nothing, an upgraded one more');
  check(MV.canHome(.29, 20, .8, .0046) && !MV.canHome(.12, 20, .8, .0046) && !MV.canHome(.29, NaN, .8, .0046), 'it goes home only when the charge lasts the walk with FLOOR to spare');
  // a whole day: drain while working, sun when low, never 0
  let c = .35, sun = false, min = 1, flips = 0; for (let t = 0; t < 4000; t++) { const st = MV.power(c, { sunning: sun }); if (st === 'low' || st === 'stop') { sun = true; flips++; } else if (st === 'work') sun = false; c = sun ? Math.min(1, c + MV.sunRate(1, true)) : Math.max(0, c - .0046); min = Math.min(min, c); }
  check(min > P.FLOOR && flips >= 3, 'a robot that only ever has its panel works, charges and works again all day and never falls to the floor (lowest ' + min.toFixed(3) + ', ' + flips + ' sun stops)');
  pass('power: low means stop and charge, then carry on; never a dead end'); }
// the wall of low ground has the name the page gives it
{ const g = MV.create({ H: (x, z) => x < 0 ? -1 : 1, sea: () => 0, dry: 0, seaName: 'ground it may not stand on' }), g2 = MV.create({ H: (x, z) => x < 0 ? -1 : 1, sea: () => 0, dry: 0 });
  check(g.why(undefined, -1, 0).name === 'ground it may not stand on' && g.why(undefined, -1, 0).code === 'sea' && g2.why(undefined, -1, 0).name === 'the sea' && g.ok(undefined, 1, 0), 'a page whose low ground is not the sea names it; without a name it is the sea');
  check(/ground it may not stand on is in the way/.test(g.spot(undefined, { x: -5, z: 0 }, 1).refuse), 'and a refused working place uses that name');
  pass('the low-ground wall carries the page\'s own name'); }
console.log('ALL PASS');
