// Locked test for the log cart ledger (cart/cart_model.js). Do not edit to make a broken version pass.
// Run: node cart/tests/test_cart.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const M = require('../cart_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const C = M.C;
/* a refusal: throws 'cart refused: ...' with the named code, and the ledger is byte for byte what it was */
function refused(L, fn, code, msg) {
  const before = M.snapshot(L); let err = null; try { fn(); } catch (e) { err = e; }
  const same = M.snapshot(L) === before;
  ok(!!err && err.refused === true && /^cart refused: /.test(err.message) && err.code === code && same, msg + (err ? ' [' + (err.code || err.message) + ']' : ' [NOT REFUSED]') + (same ? '' : ' [THE LEDGER CHANGED]'));
}
const granted = (L, fn, msg) => { let err = null; try { fn(); } catch (e) { err = e; } ok(!err, msg + (err ? ' [' + err.message + ']' : '')); };
const sound = (L, msg) => { const a = M.audit(L); ok(a.length === 0, msg + (a.length ? ' [' + a.join('; ') + ']' : '')); };
/* good witnesses */
const W = {
  close: () => ({ gap: .002, wrap: 1, still: true }), test: () => ({ rise: .02, held: .8, slip: .001 }), lift: () => ({ rise: .2, slip: .001 }),
  bunk: (lat, side, along) => ({ gap: .003, lat: lat || 0, side: side || 'L', along }), rest: () => ({ gap: .003 }), open: () => ({ clear: .06 }),
  strap: () => ({ tension: 220, over: true }), chain: () => ({ crossed: true }), hitch: () => ({ gap: .004 }), bearers: () => ({ n: 2, slope: .5 })
};
function world(nT) {
  const L = M.create();
  M.addRobot(L, { id: 'roller', tool: 'grapple', endMax: 12, tow: true }); M.addRobot(L, { id: 'crab', tool: 'claws', endMax: 12 });
  for (let i = 0; i < (nT || 1); i++) M.addTimber(L, { id: 't' + (i + 1), len: 3, wid: .24, mass: 16 });
  M.addHeap(L, { id: 'planks' }); return L;
}
const stakesOut = L => { M.stake(L, 'rear:L', false); M.stake(L, 'front:L', false); };
const stakesIn = L => { M.stake(L, 'rear:L', true); M.stake(L, 'front:L', true); };
function endOn(L, rid, tid, e, where, w) { M.close(L, rid, tid, e, W.close()); M.testLift(L, rid, W.test()); M.lift(L, rid, W.lift()); M.setOn(L, rid, where, w); M.open(L, rid, W.open()); }
function load(L, tid, lat, along) { endOn(L, 'roller', tid, 'a', 'bunk:rear', W.bunk(lat, 'L')); endOn(L, 'roller', tid, 'b', 'bunk:front', W.bunk(lat, 'L', along === undefined ? .2 : along)); }
function hitchUp(L) { M.latch(L, 'roller', true, W.hitch()); M.pin(L, true); M.chain(L, 0, true, W.chain()); M.chain(L, 1, true, W.chain()); M.jack(L, true); }
function loaded(nT) { const L = world(nT); stakesOut(L); load(L, 't1', nT > 1 ? -.15 : 0); if (nT > 1) load(L, 't2', .15); stakesIn(L); return L; }
function ready(nT) { const L = loaded(nT); M.strap(L, 0, true, W.strap()); M.strap(L, 1, true, W.strap()); hitchUp(L); return L; }
function drive(L, dist) { M.depart(L); const cap = M.speedCap(L); let v = 0; const dt = .1; while (L.cart.dist < dist) { v = Math.min(cap, v + C.ACC * dt); M.move(L, dt, v); } while (v > 0) { v = Math.max(0, v - C.ACC * dt); M.move(L, dt, v); } M.arrive(L); }

/* ---------- 1 the cart as built ---------- */
{ const L = M.create(), K = L.cart;
  ok(M.BUNKS.length === 2 && M.STAKES.length === 4 && K.straps.length === 2, 'the cart has two bunks, four side stakes and two straps');
  ok(M.STAKES.every(s => K.stakes[s]) && !K.straps[0] && !K.straps[1] && K.jack === 'down' && !K.latched && !K.pinned && !K.moving, 'it starts parked: stakes in, straps off, jack down, nothing hitched');
  ok(C.REAR < 0 && C.FRONT > 0 && C.HITCH > C.FRONT, 'the rear bunk is behind the axle, the front bunk ahead, the hitch eye ahead of that');
  ok(Object.keys(M.REFUSALS).length >= 40 && Object.keys(M.REFUSALS).every(k => typeof M.REFUSALS[k] === 'string' && M.REFUSALS[k].length > 5), 'every refusal has a name and plain words');
  sound(L, 'an empty cart is sound');
  refused(L, () => M.addRobot(L, { id: 'r', tool: 'grapple' }), 'bad_witness', 'a robot needs its end load');
  M.addRobot(L, { id: 'r', endMax: 10 }); refused(L, () => M.addRobot(L, { id: 'r', endMax: 10 }), 'duplicate', 'a robot is added once');
  ok(L.robots.r.tow === false, 'a robot has no tow hitch unless it is given one');
  refused(L, () => M.addTimber(L, { id: 't', len: 3, mass: 16 }), 'bad_witness', 'a timber needs length, width and mass');
  M.addTimber(L, { id: 't', len: 3, wid: .24, mass: 16 }); refused(L, () => M.addTimber(L, { id: 't', len: 3, wid: .24, mass: 16 }), 'duplicate', 'a timber is added once');
  ok(M.placeOf(L, L.timbers.t) === 'shore' && M.supportOf(L, L.timbers.t, 'a') === 'ground' && M.supportOf(L, L.timbers.t, 'b') === 'ground', 'a new timber lies on the shore, both ends on the ground');
  M.addHeap(L, { id: 'h' }); refused(L, () => M.addHeap(L, { id: 'h' }), 'duplicate', 'a heap is added once'); }

/* ---------- 2 the tool: closed, round, test lift, lift ---------- */
{ const L = world(2);
  refused(L, () => M.close(L, 'nobody', 't1', 'a', W.close()), 'unknown', 'an unknown robot closes nothing');
  refused(L, () => M.close(L, 'roller', 't9', 'a', W.close()), 'unknown', 'an unknown timber is not taken');
  refused(L, () => M.close(L, 'roller', 't1', 'c', W.close()), 'unknown', 'a timber has ends a and b only');
  refused(L, () => M.close(L, 'roller', 't1', 'a', { gap: .002 }), 'bad_witness', 'close needs the gap and the wrap measured');
  refused(L, () => M.close(L, 'roller', 't1', 'a', { gap: .05, wrap: 1, still: true }), 'not_at_end', 'jaws 5 cm from the timber do not close on it');
  refused(L, () => M.close(L, 'roller', 't1', 'a', { gap: -.05, wrap: 1, still: true }), 'not_at_end', 'jaws 5 cm inside the timber do not count either');
  refused(L, () => M.close(L, 'roller', 't1', 'a', { gap: .002, wrap: .6, still: true }), 'not_round', 'jaws only part way round are refused');
  refused(L, () => M.close(L, 'roller', 't1', 'a', { gap: .002, wrap: 1, still: false }), 'not_still', 'a robot still rolling does not close its tool');
  refused(L, () => M.testLift(L, 'roller', W.test()), 'not_closed', 'no test lift without a closed tool');
  refused(L, () => M.lift(L, 'roller', W.lift()), 'not_closed', 'no lift without a closed tool');
  refused(L, () => M.open(L, 'roller', W.open()), 'not_closed', 'an open tool cannot open');
  granted(L, () => M.close(L, 'roller', 't1', 'a', W.close()), 'the roller closes its grapple round end a');
  ok(L.timbers.t1.ends.a.tool === 'roller' && L.robots.roller.grip.timber === 't1' && M.supportOf(L, L.timbers.t1, 'a') === 'ground', 'closed, the end still rests on the ground: the tool has not taken the weight yet');
  refused(L, () => M.close(L, 'roller', 't2', 'a', W.close()), 'hands_full', 'one tool, one end');
  refused(L, () => M.close(L, 'crab', 't1', 'a', W.close()), 'end_taken', 'an end is in one tool only');
  refused(L, () => M.lift(L, 'roller', W.lift()), 'no_test_lift', 'no lift before the test lift');
  refused(L, () => M.setOn(L, 'roller', 'ground', W.rest()), 'not_lifted', 'an end on the ground cannot be set down');
  refused(L, () => M.testLift(L, 'roller', { rise: .02, held: .8 }), 'bad_witness', 'the test lift needs rise, hold and slip');
  refused(L, () => M.testLift(L, 'roller', { rise: .002, held: .8, slip: 0 }), 'no_test_lift', 'a rise of 2 mm is no test lift');
  refused(L, () => M.testLift(L, 'roller', { rise: .3, held: .8, slip: 0 }), 'test_too_big', 'a test lift is a small rise, not 30 cm');
  refused(L, () => M.testLift(L, 'roller', { rise: .02, held: .1, slip: 0 }), 'test_too_short', 'the test lift must be held');
  refused(L, () => M.testLift(L, 'roller', { rise: .02, held: .8, slip: .03 }), 'slipped', 'a timber that slips in the jaws fails the test lift');
  refused(L, () => M.testLift(L, 'roller', { rise: .02, held: .8, slip: -.03 }), 'slipped', 'a slip the other way fails it too');
  ok(M.supportOf(L, L.timbers.t1, 'a') === 'ground', 'after a failed test lift the end is still on the ground');
  granted(L, () => M.testLift(L, 'roller', W.test()), 'the test lift passes');
  ok(M.supportOf(L, L.timbers.t1, 'a') === 'tool:roller' && M.supportOf(L, L.timbers.t1, 'b') === 'ground' && M.placeOf(L, L.timbers.t1) === 'loading', 'one end is in the tool, the other still on the sand');
  refused(L, () => M.testLift(L, 'roller', W.test()), 'already_tested', 'the test lift is done once per take');
  refused(L, () => M.open(L, 'roller', W.open()), 'would_drop', 'the tool does not open with the end in the air');
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(0, 'L')), 'not_clear', 'an end only test lifted is not swung onto a bunk');
  refused(L, () => M.lift(L, 'roller', { rise: .2 }), 'bad_witness', 'the lift needs rise and slip');
  refused(L, () => M.lift(L, 'roller', { rise: .2, slip: .02 }), 'slipped', 'a slip during the lift is refused');
  refused(L, () => M.lift(L, 'roller', { rise: .03, slip: 0 }), 'not_clear', 'a lift must clear what the end goes over');
  granted(L, () => M.lift(L, 'roller', W.lift()), 'the lift is granted after the test lift');
  sound(L, 'one end in the air in a closed, tested tool is sound');
  /* both ends in tools at once is allowed: each end is in a closed tool */
  M.close(L, 'crab', 't1', 'b', W.close()); granted(L, () => M.testLift(L, 'crab', W.test()), 'the crab may take the other end while the roller holds the first');
  ok(M.supportOf(L, L.timbers.t1, 'b') === 'tool:crab', 'both ends are then in closed tools'); sound(L, 'both ends in closed tools is sound');
  refused(L, () => M.setOn(L, 'roller', 'ground', { gap: .2 }), 'not_seated', 'an end 20 cm up is not set down');
  refused(L, () => M.setOn(L, 'roller', 'ground', {}), 'bad_witness', 'setting down needs the gap measured');
  refused(L, () => M.setOn(L, 'roller', 'water', W.rest()), 'unknown', 'an end is set on the ground, a bunk or bearers, nothing else');
  M.setOn(L, 'roller', 'ground', W.rest()); refused(L, () => M.open(L, 'roller', {}), 'bad_witness', 'opening needs the clearance measured'); M.open(L, 'roller', W.open());
  ok(!L.robots.roller.grip && !L.timbers.t1.ends.a.tool && !L.timbers.t1.ends.a.tested, 'set down and opened, the tool is free and the test lift is spent');
  M.setOn(L, 'crab', 'ground', W.rest()); M.open(L, 'crab', W.open()); ok(M.placeOf(L, L.timbers.t1) === 'shore', 'put back, the timber is on the shore again'); }
{ const L = world(); L.robots.crab.endMax = 5;
  refused(L, () => M.close(L, 'crab', 't1', 'a', W.close()), 'too_heavy', 'an 8 kg end is too heavy for a robot rated 5 kg'); }
{ /* a tampered ledger: an end in the air with the tool gone is a fault the audit names */
  const L = world(); M.close(L, 'roller', 't1', 'a', W.close()); M.testLift(L, 'roller', W.test()); L.robots.roller.grip = null;
  ok(M.audit(L).some(s => /held by nothing/.test(s)), 'the audit names an end that nothing holds');
  const L2 = world(); L2.timbers.t1.ends.a.lifted = true; L2.timbers.t1.ends.a.tool = 'roller'; L2.robots.roller.grip = { timber: 't1', end: 'a' };
  ok(M.audit(L2).some(s => /without a test lift/.test(s)), 'the audit names an end in the air without a test lift');
  const L3 = world(); L3.timbers.t1.ends.a.tool = 'crab'; ok(M.audit(L3).some(s => /does not hold it/.test(s)), 'the audit names a tool an end claims but that does not hold it');
  const L4 = world(); L4.robots.crab.grip = { timber: 't1', end: 'b' }; ok(M.audit(L4).some(s => /does not know it/.test(s)), 'the audit names a tool that claims an end which does not know it');
  const L5 = world(); L5.timbers.t1.ends.b.rest = null; M.close(L5, 'roller', 't1', 'a', W.close());
  refused(L5, () => M.testLift(L5, 'roller', W.test()), 'other_end_loose', 'an end is not lifted when the other end rests on nothing'); }

/* ---------- 3 loading: stakes, steady cart, bunks ---------- */
{ const L = world(3); M.close(L, 'roller', 't1', 'a', W.close()); M.testLift(L, 'roller', W.test()); M.lift(L, 'roller', W.lift());
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(0, 'L')), 'stake_in_way', 'with the side stake in, nothing is loaded over that side');
  refused(L, () => M.stake(L, 'rear:X', false), 'unknown', 'there are four stakes, by name');
  refused(L, () => M.stake(L, 'rear:L', true), 'state', 'a stake that is in cannot be dropped in');
  M.stake(L, 'rear:L', false); ok(L.cart.stakes['rear:L'] === false && L.cart.stakes['rear:R'] === true, 'one stake lifts out, the others stay');
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(0, 'R')), 'stake_in_way', 'the stake on the other side is still in');
  refused(L, () => M.setOn(L, 'roller', 'bunk:middle', W.bunk(0, 'L')), 'unknown', 'there is a rear and a front bunk');
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', { gap: .003, lat: 0 }), 'bad_witness', 'a bunk seat needs the side it came over');
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', { gap: .08, lat: 0, side: 'L' }), 'not_seated', 'an end hovering over the bunk is not on it');
  L.cart.jack = 'up'; refused(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(0, 'L')), 'cart_loose', 'a cart on two wheels with no jack and no hitch is not loaded'); L.cart.jack = 'down';
  granted(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(0, 'L')), 'end a goes on the rear bunk');
  ok(M.supportOf(L, L.timbers.t1, 'a') === 'bunk:rear' && M.supportOf(L, L.timbers.t1, 'b') === 'ground' && M.placeOf(L, L.timbers.t1) === 'loading', 'one end on the rear bunk, the other still on the sand');
  ok(Math.abs(M.loadOf(L).mass - 8) < 1e-9 && M.loadOf(L).dip > 0, 'half the timber is on the cart and the cart dips'); sound(L, 'half loaded and parked is sound');
  M.open(L, 'roller', W.open());
  M.close(L, 'roller', 't1', 'b', W.close()); M.testLift(L, 'roller', W.test()); M.lift(L, 'roller', W.lift());
  M.stake(L, 'front:L', false);
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(0, 'L', .2)), 'same_bunk', 'both ends do not go on one bunk');
  refused(L, () => M.setOn(L, 'roller', 'bunk:front', W.bunk(0, 'L')), 'bad_witness', 'the second end needs the timber centre measured');
  refused(L, () => M.setOn(L, 'roller', 'bunk:front', W.bunk(0, 'L', 1.4)), 'too_short_span', 'a timber pushed so far forward that it leaves the rear bunk is refused');
  refused(L, () => M.setOn(L, 'roller', 'bunk:front', W.bunk(0, 'L', -1.0)), 'too_short_span', 'a timber so far back that it leaves the front bunk is refused');
  granted(L, () => M.setOn(L, 'roller', 'bunk:front', W.bunk(0, 'L', .2)), 'end b goes on the front bunk');
  ok(M.placeOf(L, L.timbers.t1) === 'cart' && L.timbers.t1.along === .2, 'both ends on bunks: the timber is on the cart');
  ok(Math.abs(M.loadOf(L).mass - 16) < 1e-9 && Math.abs(M.loadOf(L).dip - 16 * C.SPRING) < 1e-9, 'the whole weight is on the cart and it dips twice as far');
  M.open(L, 'roller', W.open());
  /* capacity */
  endOn(L, 'crab', 't2', 'a', 'bunk:rear', W.bunk(.2, 'L'));
  M.close(L, 'roller', 't3', 'a', W.close()); M.testLift(L, 'roller', W.test()); M.lift(L, 'roller', W.lift());
  refused(L, () => M.setOn(L, 'roller', 'bunk:rear', W.bunk(-.2, 'L')), 'bunk_full', 'a third timber is refused: never above the stakes');
  ok(C.CAP === 2, 'the cart takes two timbers side by side'); }
{ /* moving cart */
  const L = ready(); M.depart(L); const tb = L.timbers.t1;
  refused(L, () => M.stake(L, 'rear:L', false), 'cart_moving', 'no stake is lifted out of a moving cart');
  const L2 = world(2); hitchUp(L2); M.close(L2, 'crab', 't1', 'a', W.close()); M.testLift(L2, 'crab', W.test()); M.lift(L2, 'crab', W.lift()); M.depart(L2); L2.cart.stakes['rear:L'] = false;
  refused(L2, () => M.setOn(L2, 'crab', 'bunk:rear', W.bunk(0, 'L')), 'cart_moving', 'nothing is loaded onto a moving cart');
  ok(tb && M.placeOf(L, tb) === 'cart', 'the load rides on the cart'); }

/* ---------- 4 lopsided: a real state, refused by name until re-seated ---------- */
{ const L = world(); stakesOut(L); endOn(L, 'roller', 't1', 'a', 'bunk:rear', W.bunk(-.12, 'L'));
  granted(L, () => endOn(L, 'roller', 't1', 'b', 'bunk:front', W.bunk(.1, 'L', .2)), 'a beginner can set a timber down skewed: it does rest there');
  ok(M.lopsided(L).join() === 't1', 'the ledger knows it is lopsided');
  stakesIn(L); hitchUp(L);
  refused(L, () => M.strap(L, 0, true, W.strap()), 'lopsided', 'a lopsided load is not strapped');
  refused(L, () => M.depart(L), 'lopsided', 'a lopsided load does not travel');
  /* recover: lift one end, set it straight */
  M.stake(L, 'front:L', false); M.close(L, 'crab', 't1', 'b', W.close()); M.testLift(L, 'crab', W.test());
  ok(M.placeOf(L, L.timbers.t1) === 'loading', 're-seating before any journey is still loading');
  M.lift(L, 'crab', W.lift()); M.setOn(L, 'crab', 'bunk:front', W.bunk(-.1, 'L', .2)); M.open(L, 'crab', W.open()); M.stake(L, 'front:L', true);
  ok(M.lopsided(L).length === 0, 're-seated, it is no longer lopsided');
  granted(L, () => { M.strap(L, 0, true, W.strap()); M.strap(L, 1, true, W.strap()); M.depart(L); }, 'after the re-seat it is strapped and travels'); sound(L, 'and the ledger is sound'); }
{ const L = world(); stakesOut(L); load(L, 't1', -.3);
  ok(M.lopsided(L).join() === 't1', 'a timber hanging over the bunk edge is lopsided');
  refused(L, () => M.stake(L, 'rear:L', true), 'lopsided', 'the stake does not go in through an overhanging timber');
  const L2 = world(2); stakesOut(L2); load(L2, 't1', 0); load(L2, 't2', .1);
  ok(M.lopsided(L2).join() === 't2', 'two timbers set one on the other are lopsided (the second one is named)');
  const L3 = loaded(2); ok(M.lopsided(L3).length === 0, 'two timbers side by side inside the stakes are not lopsided');
  const L4 = world(); stakesOut(L4); endOn(L4, 'roller', 't1', 'a', 'bunk:rear', W.bunk(0, 'L')); M.close(L4, 'roller', 't1', 'b', W.close()); M.testLift(L4, 'roller', W.test()); M.lift(L4, 'roller', W.lift()); M.setOn(L4, 'roller', 'bunk:front', W.bunk(.04, 'L', .2));
  ok(M.lopsided(L4).length === 0, '4 cm of skew is inside the tolerance'); }

/* ---------- 5 straps ---------- */
{ const L = world();
  refused(L, () => M.strap(L, 2, true, W.strap()), 'unknown', 'there are two straps');
  refused(L, () => M.strap(L, 0, true, W.strap()), 'no_load', 'an empty cart is not strapped');
  refused(L, () => M.strap(L, 0, false), 'state', 'a strap that is off cannot come off');
  stakesOut(L); endOn(L, 'roller', 't1', 'a', 'bunk:rear', W.bunk(0, 'L'));
  refused(L, () => M.strap(L, 0, true, W.strap()), 'no_load', 'a timber with one end still on the sand is not strapped');
  M.close(L, 'roller', 't1', 'b', W.close()); M.testLift(L, 'roller', W.test()); M.lift(L, 'roller', W.lift()); M.setOn(L, 'roller', 'bunk:front', W.bunk(0, 'L', .2));
  refused(L, () => M.strap(L, 0, true, W.strap()), 'tool_on_load', 'no strap while a tool is still closed on the load');
  M.open(L, 'roller', W.open());
  refused(L, () => M.strap(L, 0, true, W.strap()), 'stakes_out', 'stakes go in before the straps');
  stakesIn(L);
  refused(L, () => M.strap(L, 0, true, { tension: 20, over: true }), 'strap_loose', 'a slack strap does not count');
  refused(L, () => M.strap(L, 0, true, { tension: 220, over: false }), 'strap_loose', 'a strap that does not go over the timber does not count');
  refused(L, () => M.strap(L, 0, true, {}), 'strap_loose', 'a strap needs its tension measured');
  granted(L, () => M.strap(L, 0, true, W.strap()), 'the rear strap goes over and is pulled tight');
  refused(L, () => M.strap(L, 0, true, W.strap()), 'state', 'a strap is put on once');
  ok(L.cart.straps[0] === true && L.cart.straps[1] === false, 'one strap on, one off');
  refused(L, () => M.stake(L, 'rear:L', false), 'strapped', 'no stake comes out while a strap is on');
  refused(L, () => M.close(L, 'roller', 't1', 'a', W.close()), 'strapped', 'no tool takes a strapped timber');
  M.strap(L, 1, true, W.strap()); granted(L, () => M.strap(L, 1, false), 'a parked cart can be unstrapped'); ok(L.cart.straps[1] === false, 'the strap is off'); }
{ const L = world(2); stakesOut(L); load(L, 't1', -.15); endOn(L, 'crab', 't2', 'a', 'bunk:rear', W.bunk(.15, 'L')); stakesIn(L);
  refused(L, () => M.strap(L, 0, true, W.strap()), 'half_loaded', 'no strap while a second timber is only half on'); }

/* ---------- 6 hitch, pin, jack ---------- */
{ const L = world();
  refused(L, () => M.latch(L, 'crab', true, W.hitch()), 'cannot_tow', 'a robot with no tow hitch cannot couple');
  refused(L, () => M.latch(L, 'nobody', true, W.hitch()), 'unknown', 'an unknown robot cannot couple');
  refused(L, () => M.latch(L, 'roller', true, { gap: .2 }), 'no_hitch', 'a coupler 20 cm from the eye does not latch');
  refused(L, () => M.latch(L, 'roller', true, {}), 'no_hitch', 'latching needs the gap measured');
  refused(L, () => M.pin(L, true), 'not_latched', 'no pin in an open hitch');
  refused(L, () => M.jack(L, true), 'not_latched', 'the jack stays down until the hitch is latched');
  refused(L, () => M.jack(L, false), 'state', 'a jack that is down cannot go down');
  refused(L, () => M.latch(L, 'roller', false), 'not_latched', 'a robot that is not hitched cannot unhitch');
  M.close(L, 'roller', 't1', 'a', W.close()); refused(L, () => M.latch(L, 'roller', true, W.hitch()), 'hands_full', 'a robot with its tool closed on a timber does not hitch up'); M.open(L, 'roller', W.open());
  granted(L, () => M.latch(L, 'roller', true, W.hitch()), 'the roller latches on');
  refused(L, () => M.close(L, 'roller', 't1', 'a', W.close()), 'hands_full', 'a hitched robot does not load');
  refused(L, () => M.latch(L, 'roller', true, W.hitch()), 'state', 'the hitch takes one robot');
  refused(L, () => M.jack(L, true), 'not_pinned', 'the jack stays down until the pin is in');
  granted(L, () => M.pin(L, true), 'the pin goes in'); refused(L, () => M.pin(L, true), 'state', 'the pin goes in once');
  refused(L, () => M.latch(L, 'roller', false), 'pinned', 'no unlatching with the pin in');
  granted(L, () => M.jack(L, true), 'the jack is wound up'); ok(M.steady(L), 'hitched, the cart is steady without its jack');
  refused(L, () => M.pin(L, false), 'jack_up', 'the pin stays in while the jack is up');
  sound(L, 'latched, pinned, jack up is sound');
  /* the two safety chains */
  refused(L, () => M.chain(L, 2, true, W.chain()), 'unknown', 'there are two safety chains');
  refused(L, () => M.chain(L, 0, true, { crossed: false }), 'chains_uncrossed', 'a chain hooked straight, not across, is refused');
  refused(L, () => M.chain(L, 0, true, {}), 'chains_uncrossed', 'a chain needs to be seen crossing');
  refused(L, () => M.chain(L, 0, false), 'state', 'a chain that is off cannot come off');
  granted(L, () => M.chain(L, 0, true, W.chain()), 'the first chain is hooked across'); refused(L, () => M.chain(L, 0, true, W.chain()), 'state', 'a chain is hooked once');
  refused(L, () => M.depart(L), 'chain_off', 'one chain is not enough to travel'); M.chain(L, 1, true, W.chain());
  M.jack(L, false); M.pin(L, false);
  refused(L, () => M.latch(L, 'roller', false), 'chained', 'no unlatching with a safety chain still on'); M.chain(L, 0, false);
  refused(L, () => M.latch(L, 'roller', false), 'chained', 'nor with the other one on'); M.chain(L, 1, false);
  L.cart.jack = 'up'; refused(L, () => M.latch(L, 'roller', false), 'jack_up', 'no unlatching with the jack up: the drawbar would drop'); L.cart.jack = 'down';
  granted(L, () => M.latch(L, 'roller', false), 'jack down, pin out, the roller unlatches'); ok(L.cart.latched === null, 'the hitch is free');
  const L2 = world(); L2.cart.jack = 'up'; ok(M.audit(L2).some(s => /drawbar is held by nothing/.test(s)) && !M.steady(L2), 'the audit names a drawbar that nothing holds');
  const L3 = world(); L3.cart.pinned = true; ok(M.audit(L3).some(s => /open hitch/.test(s)), 'the audit names a pin in an open hitch');
  const L4 = world(); L4.cart.chains[1] = true; ok(M.audit(L4).some(s => /hooked to nothing/.test(s)), 'the audit names a chain hooked to nothing');
  const L5 = world(); refused(L5, () => M.chain(L5, 0, true, W.chain()), 'not_latched', 'no chain before the hitch is latched');
  const L6 = ready(); M.depart(L6); refused(L6, () => M.chain(L6, 0, false), 'cart_moving', 'no chain comes off a moving cart'); }

/* ---------- 7 travel: every condition, each by name ---------- */
{ const tryGo = (f, code, msg) => { const L = ready(); f(L); refused(L, () => M.depart(L), code, msg); ok(M.whyNotGo(L)[1] === code, 'whyNotGo names the same reason: ' + code); };
  tryGo(L => { L.cart.jack = 'down'; L.cart.pinned = false; L.cart.chains = [false, false]; L.cart.latched = null; }, 'not_latched', 'no travel with nothing hitched');
  tryGo(L => { L.cart.jack = 'down'; L.cart.pinned = false; }, 'not_pinned', 'no travel with the pin out');
  tryGo(L => { L.cart.jack = 'down'; }, 'jack_down', 'no travel with the jack leg down');
  tryGo(L => { L.cart.chains[0] = false; }, 'chain_off', 'no travel with the first safety chain off');
  tryGo(L => { L.cart.chains[1] = false; }, 'chain_off', 'no travel with the second safety chain off');
  tryGo(L => { L.cart.stakes['front:R'] = false; }, 'stakes_out', 'no travel with a stake out');
  tryGo(L => { L.cart.straps[0] = false; }, 'strap_off', 'the rear strap forgotten: travel refused');
  tryGo(L => { L.cart.straps[1] = false; }, 'strap_off', 'the front strap forgotten: travel refused');
  tryGo(L => { L.timbers.t1.along = -.3; }, 'tail_heavy', 'load centre behind the axle: tail heavy');
  tryGo(L => { L.timbers.t1.along = .02; }, 'tail_heavy', 'load centre only just ahead of the axle: still tail heavy');
  tryGo(L => { L.timbers.t1.along = .6; }, 'nose_heavy', 'load centre far forward: nose heavy');
  tryGo(L => { L.timbers.t1.ends.b.lat = .2; }, 'lopsided', 'a skewed load does not travel');
  tryGo(L => { L.timbers.t1.ends.a.tool = 'crab'; L.robots.crab.grip = { timber: 't1', end: 'a' }; }, 'tool_on_load', 'no travel with a claw still on the load');
  tryGo(L => { M.addTimber(L, { id: 't2', len: 3, wid: .24, mass: 16 }); L.timbers.t2.ends.a.rest = 'bunk:rear'; L.timbers.t2.ends.a.lat = .2; }, 'half_loaded', 'no travel with a timber half on the cart, half on the sand');
  const L = ready(); ok(M.whyNotGo(L) === null, 'a full check list gives no reason to stay');
  const ld = M.loadOf(L); ok(ld.tongue >= C.TONGUE_MIN && ld.tongue <= C.TONGUE_MAX && ld.centre > 0, 'the load centre is ahead of the axle, ' + (ld.tongue * 100).toFixed(1) + ' percent of the weight on the drawbar');
  granted(L, () => M.depart(L), 'strapped, staked, latched, pinned, jack up: the cart may go'); ok(L.cart.moving && L.cart.trips === 1 && L.timbers.t1.carried === true, 'it is on a journey');
  refused(L, () => M.depart(L), 'state', 'a cart on a journey does not depart again'); sound(L, 'a cart under way is sound');
  const E = world(); hitchUp(E); granted(E, () => M.depart(E), 'an empty cart travels with no straps'); ok(M.speedCap(E) === C.V_EMPTY, 'an empty cart may go faster'); }
{ /* the forgotten strap, start to finish: refused, the robot goes back, then it goes */
  const L = loaded(); M.strap(L, 0, true, W.strap()); hitchUp(L);
  refused(L, () => M.depart(L), 'strap_off', 'the beginner forgot the front strap');
  M.strap(L, 1, true, W.strap()); granted(L, () => M.depart(L), 'strap on, the cart goes'); }
{ /* tail heavy, start to finish: it can be set that way, it is refused, both ends are moved forward, it goes */
  const L = world(); stakesOut(L); load(L, 't1', 0, -.25); stakesIn(L); M.strap(L, 0, true, W.strap()); M.strap(L, 1, true, W.strap()); hitchUp(L);
  ok(M.loadOf(L).tongue < 0, 'set too far back the drawbar wants to lift');
  refused(L, () => M.depart(L), 'tail_heavy', 'tail heavy: refused');
  M.strap(L, 0, false); M.strap(L, 1, false); M.stake(L, 'front:L', false);
  M.close(L, 'crab', 't1', 'b', W.close()); M.testLift(L, 'crab', W.test()); M.lift(L, 'crab', W.lift()); M.setOn(L, 'crab', 'bunk:front', W.bunk(0, 'L', .2)); M.open(L, 'crab', W.open()); M.stake(L, 'front:L', true);
  M.strap(L, 0, true, W.strap()); M.strap(L, 1, true, W.strap()); granted(L, () => M.depart(L), 'slid forward and strapped again, it goes'); }

/* ---------- 8 on the road ---------- */
{ const L = ready();
  refused(L, () => M.move(L, .1, .02), 'not_moving', 'a parked cart does not roll');
  refused(L, () => M.arrive(L), 'not_moving', 'a parked cart does not arrive');
  M.depart(L);
  refused(L, () => M.move(L, .1), 'bad_witness', 'a step needs its speed');
  refused(L, () => M.move(L, 0, .01), 'bad_witness', 'a step needs its time');
  refused(L, () => M.move(L, .1, -.01), 'bad_witness', 'the cart is not pushed backwards');
  refused(L, () => M.move(L, .1, .3), 'too_hard', 'no snatch start: 0 to 0.3 m/s in a tenth of a second is refused');
  let v = 0; for (let i = 0; i < 40; i++) { v = Math.min(C.V_LOADED, v + C.ACC * .1); M.move(L, .1, v); }
  ok(Math.abs(L.cart.v - C.V_LOADED) < 1e-9 && L.cart.dist > 1, 'a slow start brings it to its loaded speed');
  refused(L, () => M.move(L, .1, C.V_LOADED + .02), 'too_fast', 'a loaded cart is capped below the empty speed');
  ok(C.V_LOADED < C.V_EMPTY, 'loaded is slower than empty');
  refused(L, () => M.strap(L, 0, false), 'cart_moving', 'no unstrap while moving');
  refused(L, () => M.jack(L, false), 'cart_moving', 'no jack down while moving');
  refused(L, () => M.pin(L, false), 'cart_moving', 'no pin out while moving');
  refused(L, () => M.latch(L, 'roller', false), 'cart_moving', 'no unhitching while moving');
  refused(L, () => M.arrive(L), 'not_stopped', 'the journey ends only when the cart has stopped');
  refused(L, () => M.move(L, .1, 0), 'too_hard', 'no dead stop from full speed');
  const d0 = L.cart.dist; M.move(L, .1, v - .03); ok(Math.abs(L.cart.dist - d0 - (v + v - .03) / 2 * .1) < 1e-9, 'distance is counted from the speed');
  while (v > 0) { v = Math.max(0, v - C.ACC * .1); try { M.move(L, .1, v); } catch (e) { v = L.cart.v; M.move(L, .1, Math.max(0, v - C.ACC * .1)); v = L.cart.v; } }
  granted(L, () => M.arrive(L), 'slowed to a stop, it arrives'); ok(!L.cart.moving && L.cart.v === 0, 'it stands');
  const L2 = ready(); M.depart(L2); L2.cart.v = .3; L2.cart.moving = false; ok(M.audit(L2).some(s => /has speed/.test(s)), 'the audit names a cart with speed and no journey');
  const L3 = ready(); M.depart(L3); L3.cart.straps[1] = false; ok(M.audit(L3).some(s => /moving but/.test(s)), 'the audit names a moving cart with a strap off');
  const L4 = ready(); M.depart(L4); L4.cart.v = C.V_EMPTY; ok(M.audit(L4).some(s => /over its speed/.test(s)), 'the audit names a loaded cart at the empty speed');
  const L5 = world(); hitchUp(L5); M.depart(L5); M.close(L5, 'crab', 't1', 'a', W.close()); granted(L5, () => M.testLift(L5, 'crab', W.test()), 'a timber on the shore may be handled while the cart is away'); }

/* ---------- 9 unloading onto bearers ---------- */
{ const L = ready(); drive(L, 6);
  ok(L.cart.dist >= 6 && M.placeOf(L, L.timbers.t1) === 'cart', 'the load arrives on the cart');
  refused(L, () => M.close(L, 'crab', 't1', 'b', W.close()), 'strapped', 'nothing is lifted off before the straps are off');
  M.strap(L, 0, false); M.strap(L, 1, false);
  M.close(L, 'crab', 't1', 'b', W.close()); M.testLift(L, 'crab', W.test());
  refused(L, () => M.lift(L, 'crab', W.lift()), 'stake_in_way', 'an end is not lifted out between two stakes');
  M.stake(L, 'front:R', false); granted(L, () => M.lift(L, 'crab', W.lift()), 'stake out, the front end is lifted off');
  ok(M.placeOf(L, L.timbers.t1) === 'unloading' && M.supportOf(L, L.timbers.t1, 'a') === 'bunk:rear', 'one end lifted off, the other still on its bunk');
  refused(L, () => M.setOn(L, 'crab', 'bearer:planks', W.rest()), 'no_bearers', 'bearers first: no timber on a heap with no bearers');
  refused(L, () => M.setOn(L, 'crab', 'bearer:nowhere', W.rest()), 'unknown', 'an unknown heap takes nothing');
  refused(L, () => M.layBearers(L, 'planks', { n: 1, slope: 0 }), 'bearers_bad', 'one bearer is not enough');
  refused(L, () => M.layBearers(L, 'planks', { n: 2, slope: 5 }), 'bearers_bad', 'bearers on a 5 degree slope are refused');
  refused(L, () => M.layBearers(L, 'planks', { n: 2, slope: -5 }), 'bearers_bad', 'and on a slope the other way');
  refused(L, () => M.layBearers(L, 'nowhere', W.bearers()), 'unknown', 'bearers are laid at a known heap');
  refused(L, () => M.layBearers(L, 'planks', {}), 'bad_witness', 'bearers need their count and slope');
  M.layBearers(L, 'planks', W.bearers());
  granted(L, () => M.setOn(L, 'crab', 'bearer:planks', W.rest()), 'the front end is lowered onto the bearers'); M.open(L, 'crab', W.open());
  ok(M.placeOf(L, L.timbers.t1) === 'unloading' && Math.abs(M.loadOf(L).mass - 8) < 1e-9, 'one end on the bearers, one on the bunk: half the weight is still on the cart');
  refused(L, () => M.depart(L), 'half_loaded', 'the cart does not drive off with one end still on it');
  M.stake(L, 'rear:R', false); endOn(L, 'crab', 't1', 'a', 'bearer:planks', W.rest());
  ok(M.placeOf(L, L.timbers.t1) === 'heap:planks' && M.loadOf(L).mass === 0, 'both ends on the bearers: the timber is on the heap and the cart is empty');
  const c = M.counts(L); ok(c.heap === 1 && c.heaps.planks === 1 && c.cart === 0 && c.shore === 0 && c.total === 1, 'the counts say one timber, on the planks heap'); sound(L, 'unloaded, the ledger is sound');
  M.stake(L, 'front:R', true); M.stake(L, 'rear:R', true); granted(L, () => M.depart(L), 'stakes back in, the empty cart goes back for the next');
  const L2 = world(); L2.timbers.t1.ends.a.rest = 'bearer:planks'; ok(M.audit(L2).some(s => /no bearers/.test(s)), 'the audit names an end resting where no bearers are'); }
{ /* set down on the ground after a journey: its own place, still counted */
  const L = ready(); drive(L, 2); M.strap(L, 0, false); M.strap(L, 1, false); M.stake(L, 'rear:L', false); M.stake(L, 'front:L', false);
  endOn(L, 'crab', 't1', 'a', 'ground', W.rest()); endOn(L, 'crab', 't1', 'b', 'ground', W.rest());
  ok(M.placeOf(L, L.timbers.t1) === 'down' && M.counts(L).down === 1, 'a carried timber set on the ground is counted as set down, not as lost'); }

/* ---------- 10 counts balance through a whole job of two timbers ---------- */
{ const L = world(2), places = [], bal = () => { const c = M.counts(L); places.push(c); return c.shore + c.loading + c.cart + c.unloading + c.down + c.heap === c.total && c.total === 2 && M.audit(L).length === 0; };
  let good = bal(); M.layBearers(L, 'planks', W.bearers()); stakesOut(L);
  const step = f => { f(); if (!bal()) good = false; };
  for (const [tid, lat] of [['t1', -.15], ['t2', .15]]) {
    step(() => M.close(L, 'roller', tid, 'a', W.close())); step(() => M.testLift(L, 'roller', W.test())); step(() => M.lift(L, 'roller', W.lift())); step(() => M.setOn(L, 'roller', 'bunk:rear', W.bunk(lat, 'L'))); step(() => M.open(L, 'roller', W.open()));
    step(() => M.close(L, 'crab', tid, 'b', W.close())); step(() => M.testLift(L, 'crab', W.test())); step(() => M.lift(L, 'crab', W.lift())); step(() => M.setOn(L, 'crab', 'bunk:front', W.bunk(lat, 'L', .2))); step(() => M.open(L, 'crab', W.open())); }
  ok(M.counts(L).cart === 2, 'two timbers on the cart');
  step(() => stakesIn(L)); step(() => M.strap(L, 0, true, W.strap())); step(() => M.strap(L, 1, true, W.strap())); step(() => hitchUp(L)); step(() => drive(L, 8));
  step(() => M.strap(L, 0, false)); step(() => M.strap(L, 1, false)); step(() => { M.stake(L, 'rear:R', false); M.stake(L, 'front:R', false); });
  for (const tid of ['t2', 't1']) for (const e of ['b', 'a']) { step(() => M.close(L, 'crab', tid, e, W.close())); step(() => M.testLift(L, 'crab', W.test())); step(() => M.lift(L, 'crab', W.lift())); step(() => M.setOn(L, 'crab', 'bearer:planks', W.rest())); step(() => M.open(L, 'crab', W.open())); }
  ok(good, 'at every one of ' + places.length + ' steps each timber was in exactly one place and the audit was clean');
  ok(M.counts(L).heap === 2 && M.counts(L).heaps.planks === 2, 'both timbers end on the planks heap');
  ok(places.some(c => c.loading === 1) && places.some(c => c.unloading === 1) && places.some(c => c.cart === 2), 'on the way they were seen loading, on the cart and unloading');
  ok(L.log.length > 40 && L.log.every((e, i) => e.n === i + 1 && typeof e.cause === 'string' && e.cause.length > 5), 'every granted step is in the log, in order, in words');
  const kinds = {}; L.log.forEach(e => { kinds[e.type] = 1; }); ok(['timber', 'bearers', 'close', 'test', 'lift', 'set', 'open', 'stake', 'strap', 'hitch', 'chain', 'pin', 'jack', 'depart', 'arrive'].every(k => kinds[k]), 'the log has every kind of step');
  const before = L.log.length; let thrown = false; try { M.depart(L); } catch (e) { thrown = true; } ok(thrown && L.log.length === before, 'a refused step writes nothing to the log'); }

console.log(fails ? fails + ' of ' + n + ' FAILED' : 'ALL PASS (' + n + ' checks)');
process.exit(fails ? 1 : 0);
