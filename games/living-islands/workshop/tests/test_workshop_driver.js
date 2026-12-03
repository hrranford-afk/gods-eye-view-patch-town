// Locked test for workshop.js (the Workshop PAGE driver, not the tool-swap ledger). Pure node: no browser, no timers, no random.
// Each stage is driven with its own buttons and checked from the OUTSIDE against the real module: counts, places, refusals that change nothing.
// Prints PASS: lines; exits 1 with a plain FAIL: line on the first failure. Do not edit to make a broken version pass.
const W = require('../workshop.js').create();
const CREW = require('../../crew/crew_model.js');
const MK = require('../../market/market.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.stack || e)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function pass(m) { console.log('PASS: ' + m); }
const J = (o) => JSON.stringify(o);

check(W.crew && W.plank && W.drones && W.market, 'all four stages exist');
for (const k of Object.keys(W)) {
  const S = W[k], b = S.buttons();
  check(b.length >= 6 && b.every((x) => x.id && x.label), k + ': buttons have ids and labels');
  const r = S.press('no_such_button'); check(r.refused && r.ok === false, k + ': an unknown button is refused');
  check(typeof S.intro === 'string' && S.view2d && S.module, k + ': says what it is, what real module it drives and how it is drawn');
}
pass('four stages, each with named buttons, an intro, the real module named, an unknown button refused');

// ---------------- 1 CREW ----------------
{
  const S = W.crew;
  let r = S.press('pickup'); check(r.refused && /Place junk/.test(r.refused), 'crew: pickup before place is refused in plain words: ' + r.refused);
  S.reset();
  r = S.press('place'); check(r.claim.ok && r.after.shore === 3 && r.after.stock === 0 && S.view().pieces.length === 3, 'crew: place junk makes 3 pieces on the shore, stock 0');
  // preconditions are refused BEFORE the model is stepped
  const t0 = S.view().t, n0 = S.counts().log;
  for (const id of ['carry', 'drop', 'sort']) { r = S.press(id); check(r.refused && S.view().t === t0 && S.counts().log === n0, 'crew: ' + id + ' too early is refused and the model did not run (time ' + S.view().t + ')'); }
  r = S.press('pickup');
  check(!r.refused && r.claim.ok && r.delta.shore === -1 && r.delta.hand === 1 && !r.delta.stock && !r.delta.heap, 'crew: pickup moves exactly one piece from the shore to a hand: ' + J(r.delta));
  check(r.said.some((s) => /lifts/.test(s.text) && s.because), 'crew: the pick sentence has a because');
  check(r.frames.length > 5 && r.frames[0].t < r.frames[r.frames.length - 1].t, 'crew: the move comes with frames from the real model (' + r.frames.length + ')');
  const h0 = r.frames[0].robots[0], h1 = r.frames[r.frames.length - 1].robots[0];
  check(Math.hypot(h1.x - h0.x, h1.z - h0.z) > 5, 'crew: the hauler really walked (' + Math.hypot(h1.x - h0.x, h1.z - h0.z).toFixed(1) + ' m)');
  let maxv = 0; for (let i = 1; i < r.frames.length; i++) { const a = r.frames[i - 1].robots[0], b = r.frames[i].robots[0], dt = r.frames[i].t - r.frames[i - 1].t; if (dt > 0) maxv = Math.max(maxv, Math.hypot(b.x - a.x, b.z - a.z) / dt); }
  check(maxv <= 0.8 * 1.05, 'crew: frames show no teleport: the fastest step is ' + maxv.toFixed(2) + ' m/s, the robot speed is 0.8');
  r = S.press('carry'); check(!r.refused && r.claim.ok && !r.delta.hand && !r.delta.intake, 'crew: carry changes no count, only where the piece is');
  r = S.press('drop'); check(!r.refused && r.claim.ok && r.delta.hand === -1 && r.delta.intake === 1 && !r.delta.stock, 'crew: drop moves hand -1, intake +1, stock unchanged');
  r = S.press('sort'); check(!r.refused && r.claim.ok && r.delta.heap === 1 && r.delta.stock === 1, 'crew: sort puts one piece on a heap and the stock goes up by 1 in the same press');
  // the job finishes by pressing only the suggested button; the model's own audit passes at every step
  let guard = 0; while (S.suggest() && S.suggest() !== 'beam_place' && guard++ < 30) { r = S.press(S.suggest()); check(!r.refused && r.claim.ok, 'crew: suggested step ' + S.suggest() + ' works: ' + (r.refused || r.claim.text)); }
  const c = S.counts(); check(c.heap === 3 && c.stock === 3 && c.shore === 0 && c.hand === 0 && c.intake === 0, 'crew: all three pieces end on heaps and stock is 3: ' + J(c));
  check(S.suggest() === 'beam_place', 'crew: when the job is done the next suggestion is the beam');
  // the long beam
  r = S.press('beam_next'); check(r.refused, 'crew: beam step before placing the beam is refused');
  r = S.press('beam_place'); check(r.claim.ok && r.after.shore === 1, 'crew: the beam is laid (a new small job)');
  const phases = []; guard = 0; let prevStock = 0;
  while (!S.view().done && guard++ < 20) { r = S.press('beam_next'); check(!r.refused && r.claim.ok, 'crew: beam step ok: ' + (r.refused || r.claim.text)); const T = S.view().teams[0]; phases.push(T.done ? 'done' : T.phase); check(S.counts().stock >= prevStock, 'crew: stock never goes down'); prevStock = S.counts().stock; }
  check(J(phases) === J(['walk', 'engage', 'lift', 'carry0', 'carry', 'align_dest', 'lower', 'release', 'done']), 'crew: the beam goes through every phase in order: ' + J(phases));
  check(S.counts().stock === 1 && S.counts().heap === 1 && S.counts().team === 0, 'crew: the beam ends on the planks heap, stock 1');
  const lg = S.ledger().join('\n'); check(/approach/.test(lg) && /lift/.test(lg) && /return/.test(lg), 'crew: the team ledger log shows approach, lift and return');
  check(S.view().robots.every((x) => x.state === 'idle'), 'crew: both haulers are free at the end');
  r = S.press('beam_next'); check(r.refused, 'crew: pressing past the end is refused');
  S.reset(); check(S.counts().total === 0, 'crew: reset empties the stage');
  pass('crew: place, pick up, carry, drop, sort and the two-hauler beam, counts and stock exactly as stated, refusals run nothing, no teleport');
}
// determinism: the same buttons give the same log
{
  const A = require('../workshop.js').create().crew, B = require('../workshop.js').create().crew;
  for (const id of ['place', 'pickup', 'carry', 'drop', 'sort']) { A.press(id); B.press(id); }
  check(J(A.log()) === J(B.log()), 'crew: the same buttons give the same log (no random, no clock)');
  pass('crew: deterministic');
}

// ---------------- 2 PLANK ----------------
{
  const S = W.plank, ORDER = ['water', 'tender', 'dock', 'bay', 'reserve', 'approach', 'align', 'engage', 'transfer', 'travel', 'align_dest', 'lower', 'release', 'ret', 'install'];
  const WHERE = ['water', 'tender', 'dock', 'yard_bay', 'yard_bay', 'yard_bay', 'yard_bay', 'yard_bay', 'gripper:robot1', 'gripper:robot1', 'gripper:robot1', 'gripper:robot1', 'site:cistern:lining1', 'site:cistern:lining1', 'installed:cistern:lining1'];
  let r = S.press('tender'); check(r.refused, 'plank: a step before the plank exists is refused');
  ORDER.forEach((id, i) => {
    r = S.press(id); check(!r.refused && r.claim.ok, 'plank: ' + id + ' ok: ' + (r.refused || r.claim.text));
    check(S.view().place === WHERE[i], 'plank: after ' + id + ' the plank is at ' + WHERE[i] + ' but the ledger says ' + S.view().place);
    check(S.view().items.length === 1, 'plank: exactly one plank item after ' + id);
  });
  check(S.counts().log === 3 + 14 && S.counts().yard_bay_stock === 0, 'plank: the log has 17 lines and the plank no longer counts as yard-bay stock: ' + J(S.counts()));
  check(S.suggest() === null, 'plank: nothing more to suggest at the end');
  // the stock is 1 only while the plank lies in the yard bay
  S.reset(); const seen = []; for (const id of ORDER.slice(0, 9)) { S.press(id); seen.push(S.counts().yard_bay_stock); }
  check(J(seen) === J([0, 0, 0, 1, 1, 1, 1, 1, 0]), 'plank: yard-bay stock is 1 from the bay until the lift: ' + J(seen));
  // out of order is refused by the real ledger and changes nothing
  S.reset(); S.press('water'); const n0 = S.counts().log;
  for (const id of ['dock', 'bay', 'engage', 'travel', 'install']) { r = S.press(id); check(r.refused && S.counts().log === n0 && S.view().place === 'water', 'plank: ' + id + ' out of order is refused and nothing moved: ' + r.refused); }
  // a spoiled measurement is refused by the witness for every measured step
  const flags = S.toggles[0];
  for (let k = 1; k < ORDER.length; k++) {
    S.reset(); for (let j = 0; j < k; j++) S.press(ORDER[j]);
    const id = ORDER[k]; if (id === 'reserve') continue;
    const n = S.counts().log, where = S.view().place; flags.set(true); r = S.press(id); flags.set(false);
    check(r.refused && S.counts().log === n && S.view().place === where, 'plank: a spoiled measurement at "' + id + '" is refused and changes nothing: ' + r.refused);
    check(r.said.some((s) => /Measured:/.test(s.text)), 'plank: the refusal says what was measured for ' + id);
    r = S.press(id); check(!r.refused, 'plank: the same step passes with a good measurement: ' + id);
  }
  pass('plank: 15 steps, one plank one place, yard stock only in the bay, out-of-order and spoiled measurements refused with no change');
}

// ---------------- 3 DRONES ----------------
{
  const S = W.drones; let r = S.press('fly'); check(r.refused, 'drones: fly with no fleet is refused');
  S.reset(); r = S.press('start'); check(r.claim.ok && S.counts().known === 0 && S.counts().battery === 100, 'drones: a fresh fleet: all fog, battery 100');
  r = S.press('fly'); check(r.refused, 'drones: fly while on the pad is refused');
  r = S.press('send_routes'); check(!r.refused && S.counts().flying === 1, 'drones: sent');
  r = S.press('send_soil'); check(r.refused && /still out/.test(r.refused), 'drones: a second order while out is refused');
  const phases = []; let known = [], batt = [100], guard = 0;
  while (S.counts().flying && guard++ < 20) { r = S.press('fly'); check(!r.refused && r.claim.ok, 'drones: fly step ok: ' + (r.refused || r.claim.text)); phases.push(S.view().drone.phase); known.push(S.counts().known); batt.push(S.counts().battery); }
  check(J(phases) === J(['fly', 'survey', 'home', 'descend', 'upload', 'pad']), 'drones: stage order climb, fly, survey, home, descend, upload: ' + J(phases));
  check(J(known) === J([0, 0, 0, 0, 0, 9]), 'drones: the fog lifts only at the end of the upload: ' + J(known));
  check(S.counts().routes === 9 && S.counts().soil === 0, 'drones: 9 cells now know their routes, none know soil');
  check(batt.slice(0, 5).every((b, i) => i === 0 || b < batt[i - 1]), 'drones: the battery goes down while it flies: ' + J(batt));
  r = S.press('send_same'); check(r.refused && /nothing new|been there/i.test(r.refused) && S.counts().log === r.before.log, 'drones: the same look again is refused: ' + r.refused);
  r = S.press('send_far'); check(r.refused && /Too far/.test(r.refused), 'drones: a spot past the radio link is refused: ' + r.refused);
  S.toggles[0].set(true); r = S.press('send_soil'); check(r.refused && /rain/i.test(r.refused), 'drones: rain stops the order: ' + r.refused); S.toggles[0].set(false);
  r = S.press('send_soil'); check(!r.refused, 'drones: soil is a different thing to find, so it flies');
  guard = 0; while (S.counts().flying && guard++ < 20) S.press('fly');
  check(S.counts().soil === 9 && S.counts().routes === 9 && S.counts().facts === 18, 'drones: now 9 cells know soil too: ' + J(S.counts()));
  check(S.suggest() === null, 'drones: nothing more to suggest');
  pass('drones: fog lifts only on the upload, battery falls, refusals (busy, nothing new, too far, rain) run nothing');
}

// ---------------- 4 MARKET ----------------
{
  const S = W.market; let r = S.press('sort'); check(r.refused, 'market: sort before receive is refused');
  S.reset(); r = S.press('receive'); check(r.claim.ok && S.counts().L0_raw === 8, 'market: 8 raw units');
  const q0 = S.view().units.find((u) => u.id === 'pl1').pays; check(q0 === 5 * MK.PRICE.perKgRaw, 'market: a raw 5 kg plank pays by weight: ' + q0);
  r = S.press('sort'); check(r.claim.ok && S.view().units.find((u) => u.id === 'pl1').pays === MK.PRICE.sorted.planks, 'market: sorted plank pays the L1 price ' + MK.PRICE.sorted.planks);
  r = S.press('sort'); r = S.press('sort'); r = S.press('sort');
  S.press('clean'); S.press('clean'); S.press('clean');
  const u = S.view().units; check(u.find((x) => x.id === 'pl1').pays === Math.round(MK.PRICE.sorted.planks * MK.PRICE.goodPct / 100) && u.find((x) => x.id === 'pl3').pays === Math.round(MK.PRICE.sorted.planks * MK.PRICE.poorPct / 100), 'market: L2 good and poor planks pay 220 and 150 percent of L1');
  r = S.press('refine'); check(!r.refused && r.claim.ok && r.delta.L3_part === 1 && r.delta.L2_graded === -2 && r.delta.waste === 1, 'market: two good planks make one part and one offcut: ' + J(r.delta));
  check(S.view().units.find((x) => /^sawn_timber/.test(x.id)).pays === MK.PRICE.part.sawn_timber, 'market: the L3 part pays ' + MK.PRICE.part.sawn_timber);
  // schedule
  r = S.press('arrive'); check(r.refused && /no parcel boat on day 1/.test(r.refused) && /day 2/.test(r.refused), 'market: day 1 has no boat: ' + r.refused);
  check(S.view().boat.boatDays.slice(0, 14).map((b, i) => b ? i + 1 : 0).filter(Boolean).join() === '2,5,8,11,14', 'market: boat days are 2, 5, 8, 11, 14');
  r = S.press('day'); check(r.claim.ok && r.delta.day === 1 && !r.delta.log, 'market: next day moves only the calendar');
  r = S.press('offer'); check(r.refused && /no boat/.test(r.refused), 'market: offering with no boat is refused');
  // a storm cancels the boat
  S.toggles[0].set(true); r = S.press('arrive'); check(!r.refused && /cancelled/.test(r.said[0].text) && S.counts().cash === 0, 'market: a storm cancels the day 2 boat, no cash'); S.toggles[0].set(false);
  r = S.press('arrive'); check(r.refused, 'market: the day 2 boat cannot be asked for twice');
  S.press('day'); S.press('day'); S.press('day'); check(S.counts().day === 5, 'market: day 5');
  r = S.press('arrive'); check(!r.refused && r.claim.ok, 'market: the day 5 boat docks');
  // the cap of 24
  r = S.press('haul'); check(r.delta.L0_raw === 26, 'market: a big haul adds 26 raw units');
  const cap = S.offerTooMany(); check(cap.refused && /24/.test(cap.refused) && cap.n === 25, 'market: offering 25 is refused by the ledger: ' + cap.refused);
  r = S.press('offer'); check(!r.refused && r.after.offered === 24 && r.claim.ok, 'market: the offer button takes exactly 24: ' + r.after.offered);
  r = S.press('depart'); check(r.refused && /neither loaded nor kept|loaded/.test(r.refused), 'market: sailing before loading is refused: ' + r.refused);
  const worth = MK.createMarket && S.view().units.filter((x) => x.status === 'offered').reduce((a, x) => a + x.pays, 0);
  r = S.press('load'); check(!r.refused && r.after.aboard === 24 && r.after.cash === 0, 'market: loaded, not yet paid');
  r = S.press('depart'); check(!r.refused && r.claim.ok && r.after.cash === worth && r.after.sold === 24, 'market: sailing pays exactly what the units were worth (' + worth + ' pounds): ' + r.after.cash);
  check(S.suggest() === null, 'market: nothing to suggest after the sale');
  pass('market: ladder prices, refine, boat days 2/5/8, storm cancel, cap 24, cash equals the quoted worth');
}
console.log('ALL PASS');
