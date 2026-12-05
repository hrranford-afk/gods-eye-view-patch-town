/* THE DAY CLOCK AND THE SUPPLY BOAT, pure node test: no stage that waits for the player freezes the day; a missed boat comes again tomorrow;
   an order still arrives next morning; the hint line carries the boat's times from the same numbers the code uses.
   Run: node games/living-islands/tests/clock-boat-test.js   (mutants: python3 games/living-islands/tests/clock-boat-mutants.py) */
await import('../gift_day.js');
const K = globalThis.LI_GIFT.core;
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL: ') + m); if (!c) fails++; };

/* 1. no freeze: for every stage and every hour of two days, the plan runs the clock */
const stages = Object.keys(K.WIN); const frozen = [], slow = [];
for (const st of stages) for (let gh = 0; gh < 48; gh += 0.1) { const p = K.clockPlan(st, gh, 1, 0, false); if (p.mode === 'hold' || !(p.speed > 0)) frozen.push(st + '@' + gh.toFixed(1)); }
ok(stages.length >= 8 && frozen.length === 0, 'no stage in WIN (' + stages.join(',') + ') ever freezes the clock, at any hour of two days ' + frozen.slice(0, 3));
for (const st of stages) { const w = K.WIN[st], p = K.clockPlan(st, w[1] + 0.5, 1, 3, true); if (p.mode !== 'run' || p.speed < 0.2) slow.push(st); }
ok(slow.length === 0, 'half an hour after each stage window closes the day runs on at the quiet pace (' + slow + ')');
ok(K.clockPlan('delivery', 14.0, 1, 3, true).mode === 'run' && K.clockPlan('delivery', 14.5, 1, 3, true).speed > 0, 'delivery stage at 14:00 and after: the clock runs (the owner saw 14:00 stick)');
ok(K.clockPlan('done', 31.5, 1, 3, true).mode === 'run' && K.clockPlan('night', 27, 1, 3, true).mode === 'run', 'done and night stages pass their last window too');
ok(K.clockPlan('delivery', 10, 1, 3, true).mode === 'catch' && K.clockPlan('delivery', 12, 1, 3, true).mode === 'drift', 'the story pacing before and inside a window is kept (catch, drift)');
ok(K.clockPlan('delivery', 12, 40, 3, true).mode === 'wait' && K.clockPlan('delivery', 12, 40, 3, true).speed === 40, 'a deliberate wait for dawn still sets its own speed');
/* walk the clock with nothing tapped: from 05:00 it must reach next morning 07:12 whatever stage the player is stuck in */
for (const st of ['dock', 'jobs', 'delivery', 'yard', 'evening', 'night', 'done']) {
  let gh = 5, t = 0; while (gh < 31.2 && t < 1e6) { const p = K.clockPlan(st, gh, 1, 0, false); gh += p.speed * 0.5 / 20; t += 0.5; }   /* 20 real seconds per game hour at speed 1 */
  ok(gh >= 31.2, 'stage ' + st + ': held there with nothing tapped, the clock still reaches next morning (' + Math.round(t / 60) + ' real minutes)');
}

/* 2. the boat by the clock */
const L = K.BOAT.land, V = K.BOAT.leave;
ok(L === K.WIN.delivery[0] && V === K.WIN.delivery[1], 'the boat times are the delivery window numbers, not typed twice (' + L + ' to ' + V + ')');
ok(K.boatPhase(L - 1) === 'before' && K.boatPhase(L) === 'in' && K.boatPhase(V - 0.01) === 'in' && K.boatPhase(V) === 'after' && K.boatPhase(23.9) === 'after', 'before, in, after on day one');
ok(K.boatPhase(24 + L - 1) === 'before' && K.boatPhase(24 + L + 0.5) === 'in' && K.boatPhase(48 + V + 1) === 'after', 'the same three phases on day two and three: a missed boat comes again');
ok(K.boatPhase(24 + 0.5) === 'before', 'just after midnight the boat is still due later that day');
const s0 = K.newState(7); s0.letter1 = true; s0.plank = true; s0.water = true; s0.dry = 'leanto'; s0.finds = K.pickFinds(7, 2);
ok(K.stageOf(s0) === 'delivery', 'a state with the jobs done is in the delivery stage');
const s1 = Object.assign({}, s0, { crate1: true });
const T = g => K.hhmm(g);
const hl = (s, gh) => K.hintFor(Object.assign({}, s, { gh }));
ok(hl(s0, 8) === 'Supply boat lands at ' + T(L) + '.', 'before landing the hint says when: ' + hl(s0, 8));
ok(/^Boat is in\. Carry its crate/.test(hl(s0, 12)) && hl(s0, 12).indexOf(':') < 0 && hl(s1, 12).indexOf(':') < 0, 'while in: what to do, and no false leave time: ' + hl(s0, 12));
ok(/Next boat lands at /.test(hl(s0, 15)) && hl(s0, 15).indexOf(T(L)) >= 0 && /tomorrow/.test(hl(s0, 15)), 'after it leaves: when it is next due: ' + hl(s0, 15));
ok(/Catalogue/.test(hl(s1, 12)) && /Catalogue/.test(hl(s1, 15)), 'once the first crate is open the line points at the Catalogue');
ok([hl(s0, 8), hl(s0, 12), hl(s0, 15), hl(s1, 12), hl(s1, 15)].every(t => t.length <= 62 && (t.match(/\./g) || []).length <= 2), 'every boat line is one short plain line');
ok(!/boat is coming|wait on the beach/i.test(hl(s0, 12)), 'the old line that waited for ever is gone');

/* 3. nothing ordered: the stage does not dead-end; the boat comes again; an order still lands next morning */
let landings = 0, prev = 'after'; for (let gh = 5; gh < 24 * 4; gh += 0.05) { const p = K.boatPhase(gh); if (p === 'in' && prev !== 'in') landings++; prev = p; }
ok(landings === 4, 'with nothing ordered the boat lands once a day, four days in four days (' + landings + ')');
ok(K.stageOf(Object.assign({}, s0, { gh: 70 })) === 'delivery', 'no order: still the delivery stage, not lost, not stuck on a flag that needs the clock');
const r = K.placeOrder(s0.ledger, 'rope', 13);
ok(r.order && !r.order.delivered, 'an order placed in the boat window is accepted');
let arr = null; for (let gh = 13; gh < 24 * 3 && arr === null; gh += 0.25) { if (K.resolveDelivery(r.order, gh, 'fair').arrived) arr = gh; }
ok(arr !== null && arr > 24 && arr < 24 + 12, 'that order arrives next morning (game hour ' + arr + ')');
const r2 = K.placeOrder(s0.ledger, 'rope', 14.5); let late = null; for (let gh = 14.5; gh < 24 * 3 && late === null; gh += 0.25) { if (K.resolveDelivery(r2.order, gh, 'fair').arrived) late = gh; }
ok(late !== null && late > 24 && late < 24 + 12, 'an order placed after the boat has gone (14:30) still arrives next morning (' + late + ')');
console.log((fails ? 'FAILED ' : 'OK ') + (n - fails) + ' of ' + n);
process.exit(fails ? 1 : 0);
