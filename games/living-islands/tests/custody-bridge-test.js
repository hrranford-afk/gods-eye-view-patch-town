/* THE GIFT, ONE PLANK WITH AN IDENTITY (gate G1): pure node test of the bridge (custody_bridge.js part A), no browser.
   Witnesses made only from measured numbers, the shadow ledger kept beside the game's stock counts (conservation: nothing double counted, nothing lost),
   replay, failed steps change nothing, save and restore at every step (mid-carry included), the cistern's water ledger.
   Run: node games/living-islands/tests/custody-bridge-test.js */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
globalThis.LivingIslands = { custody: req('../custody/custody.js') };
await import('../custody_bridge.js');
const K = globalThis.LI_CUSTODY.core, L = globalThis.LivingIslands.custody;
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)));
const J = o => JSON.parse(JSON.stringify(o));
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };
const allTrue = o => Object.keys(o).every(k => typeof o[k] === 'boolean' ? o[k] === true : true);
const someFalse = o => Object.keys(o).some(k => o[k] === false || o[k] === undefined);

/* ---- 1. witnesses: true only from real numbers inside tolerance ---- */
const GOODM = {
  load: { dist: 1.4, room: 3, speed: .6 }, dock: { berthDist: 1.2, landR: 6, speed: .2, supportY: 1.4, tide: .3 }, bay: { clearance: 3, roomUnits: true, supportErr: .004 },
  approach: { blocked: 0, slope: .1, charge: .8 }, align: { anchorDistance: .02, tabDeg: 3, settled: true, reach: 1.02, clearance: .3 },
  engage: { gap: .016, tabT: .016, anchorDistance: .02, closeSettled: true, grip: .2, drift: 0 }, transfer: { jump: 0, mass: 2, capacity: 5, tilt: .05, charge: .7 },
  travel: { attached: true, blocked: 0, slope: .1, charge: .6 }, align_dest: { socketFree: true, clearance: .2, yawErr: .02, minClear: .05, supportErr: .003 },
  lower: { bottomErr: .002, tilt: .05 }, release: { bottomErr: .002, tilt: .05, gap: .03, tabT: .016 }, ret: { fold: .05, cargo: 0 }, install: { holdDone: true, poseErr: .01, yawErr: .02, bottomErr: .003 }
};
for (const k of Object.keys(GOODM)) {
  const w = K.W[k](GOODM[k]); ok(Object.keys(w).length >= 2 && allTrue(w) && Object.values(w).every(v => v !== undefined), 'witness ' + k + ': good measurements give a true witness');
  const empty = K.W[k]({}); ok(someFalse(empty) && !Object.values(empty).every(v => v === true), 'witness ' + k + ': nothing measured gives no true witness (unknown is not true)');
  const nan = {}; Object.keys(GOODM[k]).forEach(q => { nan[q] = typeof GOODM[k][q] === 'number' ? NaN : GOODM[k][q]; }); const wn = K.W[k](nan); ok(!Object.values(wn).every(v => v === true), 'witness ' + k + ': NaN measurements give no true witness');
}
ok(!K.W.load({ dist: 4, room: 3, speed: .6 }).itemSupportedOnDeck && !K.W.load({ dist: 1, room: 0, speed: .6 }).itemSupportedOnDeck && !K.W.load({ dist: 1, room: 1, speed: 9 }).tenderStable, 'load: too far, no room on deck, or a fast boat are each refused');
ok(!K.W.dock({ berthDist: 9, landR: 6, speed: .2, supportY: 1.4, tide: .3 }).tenderAtDock && !K.W.dock({ berthDist: 1, landR: 6, speed: .2, supportY: .3, tide: .3 }).itemSupportedOnDock, 'dock: a boat away from the landing, or a landing under water, is refused');
ok(!K.W.engage({ gap: .05, tabT: .016, anchorDistance: .02, closeSettled: true, grip: .2, drift: 0 }).gripContact && !K.W.engage({ gap: .016, tabT: .016, anchorDistance: .2, closeSettled: true, grip: .2, drift: 0 }).gripContact, 'engage: fingers that have not closed on the tab, or a tab out of reach, are not contact');
ok(!K.W.align({ anchorDistance: .02, tabDeg: 40, settled: true, reach: 1, clearance: .3 }).orientationOk && !K.W.align({ anchorDistance: .02, tabDeg: 3, settled: false, reach: 1, clearance: .3 }).jointLimitsOk, 'align: a crooked tab, or an arm still moving, is refused');
ok(!K.W.install({ holdDone: false, poseErr: .01, yawErr: .02, bottomErr: .003 }).fastened, 'install: not fastened until the held press is done');
ok(K.W.approach({ blocked: 0, slope: .1 }).battery === undefined, 'approach: an unmeasured battery is left out (the ledger then refuses)');

/* ---- 2. the one-plank chain beside a game that keeps counts ---- */
function game() { return { stock: { planks: 2 }, boatLoad: { planks: 0 }, hand: [], placed: 0, floats: 1, dock: 0, others: 2 }; }   /* two other planks in the stock, one plank-001 still floating */
const total = g => g.stock.planks + g.boatLoad.planks + g.hand.length + g.placed + g.dock + g.floats;
const EW = { tender: K.W.load(GOODM.load), dock: K.W.dock(GOODM.dock), yard: K.W.bay(GOODM.bay) };
function advance(L2, ph, extra) { const m = GOODM[ph === 'return' ? 'ret' : ph]; return L2.advance(Object.assign({ jobId: 'job1', phase: ph, witness: K.W[ph === 'return' ? 'ret' : ph](m), cause: 'job phase ' + ph }, ph === 'release' ? { completionId: 'rel1' } : {}, extra || {})); }
const STEPS = [
  ['migrate: id given once', (s, g) => { s.ledger.addItem({ id: K.ID, kind: 'plank', mass: K.PLANK_MASS, place: 'water', cause: 'the marked plank floats near the dock' }); }],
  ['water to tender', (s, g) => { s.ledger.transfer({ id: K.ID, to: 'tender', witness: EW.tender, cause: 'rowed over it, hauled aboard' }); g.floats--; g.boatLoad.planks++; }],
  ['tender to dock', (s, g) => { s.ledger.transfer({ id: K.ID, to: 'dock', witness: EW.dock, cause: 'unloaded at the landing' }); g.boatLoad.planks--; g.dock++; }],
  ['dock to yard bay', (s, g) => { s.ledger.transfer({ id: K.ID, to: 'yard_bay', witness: EW.yard, cause: 'carried up to the yard bay' }); g.dock--; g.stock.planks++; }],
  ['robot, build, job', (s, g) => { s.ledger.registerRobot({ robotId: 'rob1', tool: K.ROBOT_TOOL, capacity: K.ROBOT_CAP, cause: 'carrier 0 has an arm' }); s.ledger.defineBuild({ buildId: K.BUILD, stages: [{ name: 'Lining', sockets: { [K.SOCKET]: 'plank' } }], cause: 'the easy cistern' }); s.ledger.createJob({ jobId: 'job1', itemId: K.ID, robotId: 'rob1', dest: K.SOCK_PLACE, cause: 'the lining wants its plank' }); }],
  ['approach', (s) => advance(s.ledger, 'approach')], ['align', (s) => advance(s.ledger, 'align')], ['engage', (s) => advance(s.ledger, 'engage')],
  ['transfer to gripper', (s, g) => { advance(s.ledger, 'transfer'); g.stock.planks--; g.hand.push('planks'); }],
  ['travel', (s) => advance(s.ledger, 'travel')], ['align_dest', (s) => advance(s.ledger, 'align_dest')], ['lower', (s) => advance(s.ledger, 'lower')],
  ['release at the socket', (s, g) => { advance(s.ledger, 'release'); g.hand.pop(); g.placed++; }], ['return', (s) => advance(s.ledger, 'return')],
  ['install (held press done)', (s) => { s.ledger.install({ itemId: K.ID, completionId: 'ins1', witness: K.W.install(GOODM.install), cause: 'fastened by the held press' }); }],
  ['stage advance', (s) => { s.ledger.advanceStage({ buildId: K.BUILD, cause: 'the lining stage has its plank installed' }); }]
];
// the true list of places after each step (index 0 = before anything)
const PLACES = ['water', 'tender', 'dock', 'yard_bay', 'yard_bay', 'yard_bay', 'yard_bay', 'yard_bay', 'gripper:rob1', 'gripper:rob1', 'gripper:rob1', 'gripper:rob1', 'site:cistern:lining1', 'site:cistern:lining1', 'installed:cistern:lining1', 'installed:cistern:lining1'];
function run(restoreEach) {
  let s = K.newShadow(), g = game(); const t0 = total(g), trace = [], logs = [];
  STEPS.forEach(([name, fn], i) => {
    fn(s, g);
    if (restoreEach && !(s.ledger.where(K.ID) || '').startsWith('gripper:') && !s.ledger.reservations().length) {   /* the reserved and carry steps are restored in section 3 (a reservation is cancelled and a carry rolls back to the bay: the robot errand is not saved) */
      const before = JSON.stringify(K.pack(s)); s = K.unpack(JSON.parse(before));
      ok(JSON.stringify(K.pack(s)) === before, 'step ' + name + ': save then restore gives an identical pack');
    }
    const place = s.ledger.where(K.ID); const probs = K.auditCounts(s, { stock: g.stock, boatLoad: g.boatLoad, hand: g.hand, placed: g.placed });
    ok(total(g) === t0, 'step ' + name + ': the planks in the world are still ' + t0 + ' (water, boat, dock, stock, hand, placed)');
    ok(probs.length === 0, 'step ' + name + ': the ledger and the game counters agree' + (probs.length ? ' ' + probs[0] : ''));
    ok(place === PLACES[i], 'step ' + name + ': plank-001 is at ' + place);
    ok(K.LED && s.ledger.items().filter(x => x.id === K.ID).length === 1, 'step ' + name + ': exactly one plank-001');
    ok(L.stockCounts(s.ledger).planks === (place === 'yard_bay' ? 1 : 0), 'step ' + name + ': the derived plank stock counts plank-001 once in the yard bay and never elsewhere');
    trace.push(name + ':' + place + ':' + g.stock.planks);
  });
  return { s, g, trace };
}
const straight = run(false);
eq(straight.s.ledger.where(K.ID), 'installed:cistern:lining1', 'the plank ends installed in the cistern frame');
eq([straight.g.stock.planks, straight.g.boatLoad.planks, straight.g.hand.length, straight.g.placed, straight.g.dock, straight.g.floats], [2, 0, 0, 1, 0, 0], 'the game counters at the end: the two other planks untouched, one placed, none in hand, none floating');
eq(straight.s.ledger.log().map(e => e.n), straight.s.ledger.log().map((e, i) => i + 1), 'the log is numbered 1 to ' + straight.s.ledger.log().length + ' without a gap');
ok(straight.s.ledger.log().every(e => typeof e.cause === 'string' && e.cause.trim().length > 3), 'every log line has a named cause');
const moves = straight.s.ledger.log().filter(e => e.from !== undefined && e.to !== undefined && e.from !== e.to).map(e => e.from + '>' + e.to).join(' ');
eq(moves, 'water>tender tender>dock dock>yard_bay yard_bay>gripper:rob1 gripper:rob1>site:cistern:lining1 site:cistern:lining1>installed:cistern:lining1', 'the custody moves are exactly water, tender, dock, yard bay, gripper, socket, installed, in that order');

/* ---- 3. save and restore at every step, mid-carry included: the same one plank in one place ---- */
{
  // chain with a restore after every step up to the grip; at a carry step the plank returns to the bay, so the test runs a second chain that re-reserves and continues
  let s = K.newShadow(), g = game();
  const upto = (k) => STEPS.slice(0, k).forEach(([nm, fn]) => fn(s, g));
  for (let k = 1; k <= STEPS.length; k++) {
    s = K.newShadow(); g = game(); upto(k);
    const place = s.ledger.where(K.ID), before = K.pack(s); const r = K.unpack(J(before)); const hand = g.hand.slice(), st = Object.assign({}, g.stock);
    if (place.indexOf('gripper:') === 0) { ok(r.ledger.where(K.ID) === 'yard_bay' && r.ledger.item(K.ID).id === K.ID, 'after step ' + k + ' (' + STEPS[k - 1][0] + '): mid-carry load gives the same one plank in the yard bay'); ok(K.auditCounts(r, { stock: { planks: st.planks + hand.length }, boatLoad: g.boatLoad, hand: [], placed: g.placed }).length === 0, 'after step ' + k + ': stock plus the unit from the hand agrees with the ledger'); }
    else if (s.ledger.reservations().length) { ok(r.ledger.where(K.ID) === place && r.ledger.reservations().length === 0 && r.ledger.jobs()[0].status === 'aborted' && r.note.length === 1, 'after step ' + k + ' (' + STEPS[k - 1][0] + '): load cancels the reservation (the robot errand is not saved) and the same one plank stays in the yard bay'); ok(K.auditCounts(r, { stock: g.stock, boatLoad: g.boatLoad, hand: g.hand, placed: g.placed }).length === 0, 'after step ' + k + ': counters agree after the cancel'); }
    else ok(r.ledger.where(K.ID) === place && JSON.stringify(K.pack(r)) === JSON.stringify(before), 'after step ' + k + ' (' + STEPS[k - 1][0] + '): load gives the same plank in the same place');
    ok(throws(() => K.unpack(Object.assign(J(before), { v: 2 }))), 'after step ' + k + ': a save of another version is refused');
  }
}
const withRestore = run(true);
eq(withRestore.trace, straight.trace, 'the chain with a save and restore after every step gives the identical trace');
eq(withRestore.s.ledger.log(), straight.s.ledger.log(), 'and the identical log');

/* ---- 4. replay, double claims, failed steps change nothing ---- */
{
  const s = straight.s, before = JSON.stringify(K.pack(s));
  s.ledger.advance({ jobId: 'job1', phase: 'release', witness: K.W.release(GOODM.release), cause: 'late duplicate', completionId: 'rel1' });
  s.ledger.install({ itemId: K.ID, completionId: 'ins1', witness: K.W.install(GOODM.install), cause: 'late duplicate' });
  ok(JSON.stringify(K.pack(s)) === before, 'replaying the release and the install adds no plank, no log line and no stock');
  ok(throws(() => s.ledger.addItem({ id: K.ID, kind: 'plank', mass: 2, place: 'water', cause: 'again' })) && s.ledger.items().length === 1, 'giving the id again (a second migration) is refused: still one plank');
}
{
  const s = K.newShadow(); s.ledger.addItem({ id: K.ID, kind: 'plank', mass: 2, place: 'water', cause: 'floats' }); const b0 = JSON.stringify(K.pack(s));
  ok(throws(() => s.ledger.transfer({ id: K.ID, to: 'dock', witness: EW.dock, cause: 'skip the boat' })) && JSON.stringify(K.pack(s)) === b0, 'water to dock (skipping the tender) is refused and changes nothing');
  ok(throws(() => s.ledger.transfer({ id: K.ID, to: 'tender', witness: K.W.load({ dist: 5, room: 3, speed: .6 }), cause: 'too far' })) && JSON.stringify(K.pack(s)) === b0, 'a hauling witness from a boat too far away is refused and changes nothing');
  ok(throws(() => s.ledger.transfer({ id: K.ID, to: 'tender', witness: K.W.load({}), cause: 'nothing measured' })) && JSON.stringify(K.pack(s)) === b0, 'a transfer with nothing measured is refused and changes nothing');
  ok(throws(() => s.ledger.transfer({ id: K.ID, to: 'tender', witness: EW.tender })) && JSON.stringify(K.pack(s)) === b0, 'a transfer with no named cause is refused');
}
{
  const s = K.newShadow(); let g = game(); STEPS.slice(0, 5).forEach(([, f]) => f(s, g)); const b0 = JSON.stringify(K.pack(s));
  ok(throws(() => advance(s.ledger, 'approach', { witness: K.W.approach({ blocked: 3, slope: .1, charge: .8 }) })) && JSON.stringify(K.pack(s)) === b0, 'a blocked route is refused and nothing moves');
  advance(s.ledger, 'approach'); advance(s.ledger, 'align');
  ok(throws(() => advance(s.ledger, 'engage', { witness: K.W.engage({ gap: .05, tabT: .016, anchorDistance: .02, closeSettled: true, grip: .2, drift: 0 }) })), 'the fingers not closed on the tab: no engage (P01, P02)');
  ok(throws(() => advance(s.ledger, 'transfer')), 'a lift with no engage is refused (no grip, no lift, no stock change)');
  ok(throws(() => s.ledger.createJob({ jobId: 'job2', itemId: K.ID, robotId: 'rob1', dest: K.SOCK_PLACE, cause: 'second claim' })), 'two jobs cannot claim the one plank (P10)');
}

/* ---- 5. the other planks: the plank in the ledger is kept back from every other user ---- */
{
  const s = K.newShadow(); s.ledger.addItem({ id: K.ID, kind: 'plank', mass: 2, place: 'water', cause: 'floats' });
  eq([K.reservedUnits(s, 'planks'), K.reservedUnits(s, 'rope')], [0, 0], 'while the plank floats nothing is held back from the stock');
  s.ledger.transfer({ id: K.ID, to: 'tender', witness: EW.tender, cause: 'aboard' }); s.ledger.transfer({ id: K.ID, to: 'dock', witness: EW.dock, cause: 'dock' }); s.ledger.transfer({ id: K.ID, to: 'yard_bay', witness: EW.yard, cause: 'bay' });
  eq([K.reservedUnits(s, 'planks'), K.reservedUnits(s, 'rope'), K.reservedUnits(s, 'metal')], [1, 0, 0], 'in the yard bay one plank unit is held back, so the dock job cannot take it (and no other kind is touched)');
  const bad = K.auditCounts(s, { stock: { planks: 0 }, boatLoad: { planks: 0 }, hand: [], placed: 0 }); ok(bad.length === 1, 'audit: a stock that lost the plank is reported (' + bad[0] + ')');
  const bad2 = K.auditCounts(K.unpack(K.pack(Object.assign(K.newShadow(), { ledger: s.ledger }))), { stock: { planks: 1 }, boatLoad: { planks: 0 }, hand: [], placed: 0 }); ok(bad2.length === 0, 'audit: stock 1 with the plank in the bay is consistent');
}

/* ---- 6. the cistern's water: a separate ledger, rain only, never above the capacity, overflow counted, nothing drawn by magic ---- */
{
  let w = K.waterNew();
  ok(w.ml === 0 && w.catching === false, 'a new cistern holds no water and catches none');
  eq(K.waterRain(w, 'rain', 100), w, 'with no gutter (cistern not finished) rain adds nothing and is not counted');
  w = Object.assign({}, w, { catching: true });
  eq(K.waterRain(w, 'fair', 600), w, 'fair weather adds nothing (water comes only from rain)');
  eq(K.waterRain(w, 'overcast', 600), w, 'cloud alone adds nothing');
  const w1 = K.waterRain(w, 'rain', 10); eq([w1.ml, w1.rainedMl, w1.overflowMl], [16000, 16000, 0], 'ten seconds of rain at 1.6 L/s add 16 litres');
  ok(K.waterRain(w, 'showers', 10).ml < w1.ml && K.waterRain(w, 'storm', 10).ml > w1.ml, 'showers add less than rain, a storm adds more');
  let x = w; for (let i = 0; i < 20000; i++) { x = K.waterRain(x, 'storm', 1.37); if (x.ml > x.capMl) break; }
  ok(x.ml <= x.capMl && x.ml === x.capMl, 'the volume never goes above the capacity (' + K.waterLitres(x) + ' of ' + x.capMl / 1000 + ' litres)');
  ok(x.overflowMl > 0 && x.rainedMl === x.ml + x.overflowMl + x.drawnMl, 'overflow is counted and the books balance: rained = stored + overflow + drawn (' + x.rainedMl + ' = ' + x.ml + ' + ' + x.overflowMl + ')');
  let y = w; let sum = 0; for (let i = 0; i < 5000; i++) { y = K.waterRain(y, i % 3 ? 'rain' : 'showers', .0173); sum++; } ok(y.rainedMl === y.ml + y.overflowMl + y.drawnMl, 'tiny steps keep the integer books exact (no rounding leak after ' + sum + ' steps)');
  ok(throws(() => K.waterDraw(w1, '', 5)) && throws(() => K.waterDraw(w1, 'garden', 0)) && throws(() => K.waterDraw(w1, 'garden', 17)) && throws(() => K.waterDraw(w1, 'garden', -2)), 'a draw with no named use, no volume, a negative volume or more than is there is refused');
  const d = K.waterDraw(w1, 'trough', 6); eq([d.ml, d.drawnMl, d.rainedMl], [10000, 6000, 16000], 'a named draw takes exactly its litres out and counts them as drawn, not as rain');
  ok(d.rainedMl === d.ml + d.overflowMl + d.drawnMl, 'the books still balance after a draw');
  const r = K.waterCheck(J(x)); eq(r, x, 'a full cistern saves and loads exactly');
  for (const bad of [Object.assign(J(x), { ml: x.ml - 1 }), Object.assign(J(x), { capMl: 5 }), Object.assign(J(x), { ml: -1 }), Object.assign(J(x), { catching: 'yes' }), Object.assign(J(w1), { ml: 1.5 }), 'water']) ok(throws(() => K.waterCheck(bad)), 'a corrupt water save is refused: ' + JSON.stringify(bad).slice(0, 60));
  eq(K.waterCheck(undefined), K.waterNew(), 'a save with no water starts empty');
  const sh = K.newShadow(); sh.water = x; eq(K.unpack(K.pack(sh)).water, x, 'the water rides in the custody save');
  ok(Math.abs(K.waterFill(x) - 1) < 1e-9 && K.waterFill(K.waterNew()) === 0, 'the fill fraction is 0 for empty and 1 for full');
}

/* ---- 6b. the putback fault: the ledger refuses 'travel' after 'transfer' succeeded; the plank is on the arm and the job must be recoverable ---- */
{
  const s = K.newShadow(), g = game(); STEPS.slice(0, 9).forEach(([, f]) => f(s, g)); const t0 = total(g);
  eq(s.ledger.where(K.ID), 'gripper:rob1', 'putback fault: after the transfer the plank is on the arm');
  ok(throws(() => advance(s.ledger, 'travel', { witness: K.W.travel({ attached: true, blocked: 3, slope: .1, charge: .6 }) })), 'putback fault reproduced: the travel step is refused after the transfer succeeded');
  eq([s.ledger.where(K.ID), s.ledger.job('job1').status, s.ledger.job('job1').phase], ['gripper:rob1', 'active', 'transfer'], 'putback fault: the refusal changes nothing, the plank is still on the arm and the job still active');
  const b0 = JSON.stringify(K.pack(s));
  ok(throws(() => s.ledger.abortJob({ jobId: 'job1', cause: 'no support named' })) && JSON.stringify(K.pack(s)) === b0, 'an abort with no witnessed support is refused: the plank cannot be dropped into thin air');
  ok(throws(() => s.ledger.abortJob({ jobId: 'job1', witness: { stableSupport: true, place: 'water' }, cause: 'in the sea' })) && JSON.stringify(K.pack(s)) === b0, 'an abort naming an unrecorded place (the sea) is refused');
  ok(throws(() => s.ledger.abortJob({ jobId: 'job1', witness: { stableSupport: false, place: 'yard_bay' }, cause: 'unsupported' })) && JSON.stringify(K.pack(s)) === b0, 'an abort whose support is not witnessed stable is refused');
  s.ledger.abortJob({ jobId: 'job1', witness: { stableSupport: true, place: 'yard_bay' }, cause: 'travel refused after the lift: the plank was carried back and set down on the yard bench' });
  g.stock.planks++; g.hand.pop();   /* the game's own put-back step: the unit goes from the hand to the stock in the same step */
  eq([s.ledger.where(K.ID), s.ledger.job('job1').status, s.ledger.reservations().length], ['yard_bay', 'aborted', 0], 'putback: the job ends aborted, the reservation is gone and the plank is in the yard bay');
  ok(s.ledger.items().filter(x => x.id === K.ID).length === 1 && total(g) === t0, 'putback: exactly one plank-001 and the planks in the world are still ' + t0);
  eq(K.auditCounts(s, { stock: g.stock, boatLoad: g.boatLoad, hand: g.hand, placed: g.placed }), [], 'putback: the ledger audit passes against the game counters');
  ok(s.ledger.log().some(e => e.from === 'gripper:rob1' && e.to === 'yard_bay' && /carried back/.test(e.cause)), 'putback: the abort is in the log with its cause (gripper to yard bay)');
  s.ledger.createJob({ jobId: 'job2', itemId: K.ID, robotId: 'rob1', dest: K.SOCK_PLACE, cause: 'a new job after the putback' });
  advance(s.ledger, 'approach', { jobId: 'job2' });
  eq([s.ledger.job('job2').status, s.ledger.job('job2').phase], ['active', 'approach'], 'putback: a new job can start for the same robot and plank and its first step is accepted');
  const r = K.unpack(J(K.pack(s))); ok(r.ledger.where(K.ID) === 'yard_bay', 'putback: save and load keeps the one plank in the yard bay');
}
/* the putback clocks (putbackDecide is pure and is the very function the bridge's pbTick runs), driven here with frames of dt = 1/60 s and the same reset the bridge does on a new plan */
{
  const D = K.putbackDecide, PB = K.PB, dt = 1 / 60;
  /* a driver that mimics pbTick: j.t counts the walk and is reset when a plan is made, pbTotal is never reset; planOk says whether a robot could be lent */
  function drive(hasPutLegAfterPlan, planOk, walkS) {
    const j = { total: 0, retry: 0, t: 0, hasPut: false, plans: 0, replans: 0 }; let frames = 0, ended = null;   /* the errand starts at cgrab: no putback leg yet */
    while (frames < 60 * 400 && !ended) { frames++; j.t += dt; const d = D({ total: j.total, retry: j.retry, t: j.t, hasPutLeg: j.hasPut }, dt); j.total = d.total; j.retry = d.retry;
      if (d.act === 'terminal') ended = 'terminal'; else if (d.act === 'replan') { j.replans++; if (planOk) { j.hasPut = hasPutLegAfterPlan; j.t = 0; j.retry = 0; } }
      else if (d.act === 'go' && j.hasPut && j.t >= walkS) ended = 'arrived'; }
    return { ended, seconds: frames * dt, replans: j.replans };
  }
  const a = drive(true, true, 60); eq([a.ended, a.replans], ['arrived', 1], 'putback clocks: errand at cgrab is replaced once (after 1 s) and then a 60 s walk is left alone (no re-plan every second)');
  const b = drive(true, true, 85); ok(b.ended === 'arrived' && b.replans === 1, 'putback clocks: an 85 s walk (under the 90 s limit) is never re-planned');
  const c = drive(true, true, 1e9); ok(c.ended === 'terminal' && c.seconds <= PB.TOTAL_S + 1, 'putback clocks: a putback that never succeeds ends in the terminal path within ' + PB.TOTAL_S + ' s of dt (' + c.seconds.toFixed(1) + ' s)');
  const d2 = drive(true, false, 5); ok(d2.ended === 'terminal' && d2.seconds <= PB.TOTAL_S + 1, 'putback clocks: no robot can ever be lent: still the terminal path within ' + PB.TOTAL_S + ' s (' + d2.seconds.toFixed(1) + ' s)');
  eq(D({ total: 0, retry: 0, t: 5, hasPutLeg: true }, dt).act, 'go', 'putback clocks: a walking errand with a putback leg is quiet');
  eq(D({ total: 0, retry: 0, t: 0, hasPutLeg: false }, dt).act, 'wait', 'putback clocks: a wrong errand waits under a second before it is planned again');
  eq(D({ total: PB.TOTAL_S, retry: 0, t: 0, hasPutLeg: true }, dt).act, 'terminal', 'putback clocks: the total clock wins over a walk that looks fine');
  /* the bridge wiring, read from the code with comments removed */
  const src = (await import('node:fs')).readFileSync(new URL('../custody_bridge.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const fn = n => { const a0 = src.indexOf('function ' + n + '('); return src.slice(a0, src.indexOf('\nfunction ', a0 + 5)); };
  ok(/travel refused[^\n]*\n?[^\n]*if \(!startPutback\(j,/.test(fn('doTransfer')) && !/startPutback\(j,[^\n]*\|\|/.test(fn('doTransfer')), 'bridge: a refused travel after the transfer calls startPutback, and a failed plan falls into the putback phase where the clocks run');
  ok(/act: 'cputback'[\s\S]*X\.borrow/.test(fn('startPutback')), 'bridge: startPutback builds a cputback leg and borrows the robot for it');
  ok(/pbTick\(j, dt, e\.legs\.some\(l => l\.act === 'cputback'\)\) !== 'go'/.test(fn('putbackStep')) && /putbackDecide\(/.test(fn('pbTick')) && /abortJob\([\s\S]*X\.release\(j\.i\)/.test(fn('putbackTerminal')), 'bridge: putbackStep runs the clocks with "has a putback leg" (walking legs are quiet), and the terminal path ends the job with abortJob and releases the robot');
  ok(/lostErrand\(j, o, dt\)/.test(fn('jobTick')) && /else pbTick\(j, dt, false\)/.test(fn('lostErrand')), 'bridge: lostErrand gets the real dt and a lost putback errand goes through the same clocks');
}

/* ---- 7. rails ---- */
{
  const src = (await import('node:fs')).readFileSync(new URL('../custody_bridge.js', import.meta.url), 'utf8'), a = src.slice(0, src.indexOf('if (typeof window')).replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/Math\.random|Date\.now|performance\.now|setTimeout|setInterval/.test(a), 'the pure part uses no random, no wall clock and no timer');
  ok(!/(\/home\/|\/Users\/|C:\\\\|@[a-z0-9.-]+\.[a-z]{2,}|token|secret|password)/i.test(src), 'no private path, address or secret in the file');
}
console.log('\n' + (n - fails) + ' of ' + n + ' checks passed'); process.exit(fails ? 1 : 0);
