// Tests for the jetty fitting model (jetty/fit_model.js): one plank, two bearers, two bolts, a spacer blade.
// Run: node jetty/tests/test_fit.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const M = require('../fit_model.js'), CU = require('../../custody/custody.js'), GM = require('../../grip/grip_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const refused = (r, why) => r && r.ok === false && r.why === why && typeof r.text === 'string' && r.text.length > 8 && !/undefined|NaN|\[object/.test(r.text);
const snap = S => JSON.stringify({ f: S.fit, l: S.ledger.snapshot() });
const P = 'plank-knot', PREV = 'plank-prev', B = M.C.BLADE_MM;
/* good witnesses (what the page measures) */
const W = {
  set_out: { stakes: 4, strings: 2, taut: true, gaugeMm: 1040 }, bearers: { bearers: 2, onPiles: true, offLineMm: 2 },
  pick: { gripOffset: .01, padGapA: .001, padGapB: .002, locked: true, battery: 1 }, carry: { clear: .3, battery: 1 },
  lower: { contactA: .001, contactB: .002, gapMm: 60, jawsOpen: true }, push_home: { gapMm: 20 }, insert_blade: { gapMm: B, depthMm: 60 },
  start: { proudMm: 40, offMm: 1 }, withdraw_blade: { clearMm: 80 }, tighten: { proudMm: 0 }, stow: { armFolded: true }
};
const DO = {
  set_out: S => M.setOut(S, W.set_out), bearers: S => M.seatBearers(S, W.bearers), pick: S => M.pick(S, P, W.pick), carry: S => M.carry(S, W.carry), lower: S => M.lower(S, W.lower),
  push_home: S => M.pushHome(S, W.push_home), insert_blade: S => M.insertBlade(S, W.insert_blade),
  start_A: S => { const t = M.takeBolt(S, 'A'); return t.ok ? M.startBolt(S, 'A', W.start) : t; }, start_B: S => { const t = M.takeBolt(S, 'B'); return t.ok ? M.startBolt(S, 'B', W.start) : t; },
  withdraw_blade: S => M.withdrawBlade(S, W.withdraw_blade), tighten_A: S => M.tighten(S, 'A', W.tighten), tighten_B: S => M.tighten(S, 'B', W.tighten)
};
/* a fresh job run up to and including a named step (or none) */
const upTo = (step, o) => { const S = M.create(o); if (step) for (const s of M.ORDER) { const r = DO[s](S); if (!r.ok) throw new Error('setup: ' + s + ' refused: ' + r.text); if (s === step) break; } return S; };
const exactlyOnce = S => Object.keys(S.fit.planks).every(id => M.count(S, id) === 1 && S.ledger.items().filter(it => it.id === id).length === 1 && ['stock', 'held', 'resting', 'seated'].indexOf(M.where(S, id).state) >= 0);

/* ---- 1 the start ---- */
{ const S = M.create();
  ok(M.ORDER.join() === 'set_out,bearers,pick,carry,lower,push_home,insert_blade,start_A,start_B,withdraw_blade,tighten_A,tighten_B', '1 twelve steps in the guide\'s order');
  ok(M.where(S, P).state === 'stock' && M.where(S, PREV).state === 'seated' && M.where(S, PREV).slot === 'd1' && M.traversable(S, PREV), '1 at the start the marked plank is in stock and the previous plank is fixed at d1, walkable');
  ok(S.fit.planks[P].mark === 'knot' && S.fit.blade.state === 'holder' && M.boltState(S, P, 'A') === 'tray' && M.boltState(S, P, 'B') === 'tray' && M.trayBolts(S).length === 2, '1 the plank has its mark; the blade is in its holder; two bolts in the tray');
  ok(M.remaining(S).join() === M.ORDER.join() && !M.traversable(S, P) && !M.finished(S), '1 every step remains; the plank is not walkable');
  ok(M.audit(S) === true && exactlyOnce(S) && M.count(S, 'plank-none') === 0, '1 the start state passes its audit; each plank is recorded once (and a plank nobody has is recorded nowhere)');
  ok(M.SHAPE === GM.SHAPES.planks && M.C.GRIP_OFF === CU.ANCHOR_TOL && M.C.PAD_GAP === GM.C.CONTACT && M.TOOL === 'grapple' && CU.TOOLS_FOR.plank.indexOf(M.TOOL) >= 0 && S.ledger.robots()[0].capacity === GM.TOOLS.grapple.maxMass, '1 the plank, the grip numbers and the tool are the custody and grip ledgers\' own, not a second table');
  ok(M.line(S) === 'Plank: in stock. Blade: in its holder. Bolts: A in the tray, B in the tray.', '1 the one-line readout: "' + M.line(S) + '"'); }

/* ---- 2 the whole job in order; the plank exists exactly once in every state ---- */
{ const S = M.create(), states = [], want = { set_out: 'stock', bearers: 'stock', pick: 'held', carry: 'held', lower: 'resting', push_home: 'resting', insert_blade: 'resting', start_A: 'resting', start_B: 'resting', withdraw_blade: 'resting', tighten_A: 'resting', tighten_B: 'seated' };
  let good = true, once = true, aud = true, rem = true, trav = true;
  M.ORDER.forEach((s, i) => { const r = DO[s](S); if (!r.ok) good = false; states.push(M.where(S, P).state); if (M.where(S, P).state !== want[s]) good = false; if (!exactlyOnce(S)) once = false; try { M.audit(S); M.restore(M.snapshot(S)); } catch (e) { aud = false; console.log('   ' + s + ': ' + e.message); }
    if (M.remaining(S, P).join() !== M.ORDER.slice(i + 1).join()) { rem = false; console.log('   after ' + s + ' remaining: ' + M.remaining(S, P).join()); } if (M.traversable(S, P) !== (s === 'tighten_B')) trav = false; });
  ok(good, '2 all twelve steps are accepted in order (' + states.join(' ') + ')');
  ok(once, '2 after every step each plank is recorded in exactly one place'); ok(aud, '2 after every step the state passes its audit and survives save and reload');
  ok(rem, '2 after every step the remaining list is exactly the steps after it'); ok(trav, '2 the plank is walkable only after the second bolt is tight');
  ok(M.where(S, P).place === 'installed:jetty:d2' && S.fit.planks[P].gapMm === B && S.fit.planks[P].contactA && S.fit.planks[P].contactB, '2 seated at d2: both contacts, a gap of one blade (' + B + ' mm), installed in the custody ledger');
  ok(M.line(S) === 'Plank: seated, gap 14 mm, safe to walk on. Blade: withdrawn. Bolts: A tight, B tight.', '2 readout at the end: "' + M.line(S) + '"');
  ok(S.fit.log.map(e => e.step).join() === 'set_out,bearers,pick,carry,lower,push_home,insert_blade,take_A,start_A,take_B,start_B,withdraw_blade,tighten_A,tighten_B' && S.fit.log.every((e, i) => e.n === i + 1), '2 the log is gapless and names each step once');
  ok(refused(M.stow(S, {}), 'arm_out') && M.stow(S, W.stow).ok && S.fit.job === null && S.fit.blade.state === 'holder' && S.ledger.jobs()[0].status === 'done', '2 the arm folds away: the job is closed in the ledger and the blade is back in its holder');
  ok(!M.finished(S) && M.openSlots(S).join() === 'd3,d4', '2 the deck is not finished: d3 and d4 are open'); }

/* ---- 3 every step out of order is refused with its reason, and changes nothing ---- */
{ const TRY = {
    set_out: S => M.setOut(S, W.set_out), bearers: S => M.seatBearers(S, W.bearers), pick: S => M.pick(S, P, W.pick), carry: S => M.carry(S, W.carry), lower: S => M.lower(S, W.lower), push_home: S => M.pushHome(S, W.push_home),
    insert_blade: S => M.insertBlade(S, W.insert_blade), take_A: S => M.takeBolt(S, 'A'), take_B: S => M.takeBolt(S, 'B'), start_A: S => M.startBolt(S, 'A', W.start), start_B: S => M.startBolt(S, 'B', W.start),
    withdraw_blade: S => M.withdrawBlade(S, W.withdraw_blade), tighten_A: S => M.tighten(S, 'A', W.tighten), tighten_B: S => M.tighten(S, 'B', W.tighten) };
  /* [state reached, step tried, reason] */
  const T = [
    [null, 'bearers', 'not_set_out'], [null, 'pick', 'no_bearers'], ['set_out', 'pick', 'no_bearers'], ['set_out', 'set_out', 'already_set_out'], ['bearers', 'bearers', 'bearers_present'],
    ['bearers', 'carry', 'nothing_held'], ['bearers', 'lower', 'nothing_held'], ['bearers', 'push_home', 'not_resting'], ['bearers', 'insert_blade', 'not_resting'], ['bearers', 'take_A', 'not_resting'], ['bearers', 'start_A', 'not_resting'], ['bearers', 'tighten_A', 'not_resting'], ['bearers', 'withdraw_blade', 'blade_not_in'],
    ['pick', 'pick', 'claw_full'], ['pick', 'lower', 'not_carried'], ['pick', 'push_home', 'not_resting'], ['pick', 'start_A', 'not_resting'], ['pick', 'tighten_B', 'not_resting'],
    ['carry', 'carry', 'already_carried'], ['carry', 'push_home', 'not_resting'], ['carry', 'insert_blade', 'not_resting'],
    ['lower', 'pick', 'plank_unfixed'], ['lower', 'lower', 'nothing_held'], ['lower', 'insert_blade', 'not_home'], ['lower', 'take_A', 'gap_not_set'], ['lower', 'start_A', 'not_home'], ['lower', 'withdraw_blade', 'blade_not_in'], ['lower', 'tighten_A', 'not_started'],
    ['push_home', 'push_home', 'already_home'], ['push_home', 'take_A', 'gap_not_set'], ['push_home', 'start_A', 'gap_not_set'], ['push_home', 'tighten_A', 'not_started'], ['push_home', 'withdraw_blade', 'blade_not_in'],
    ['insert_blade', 'insert_blade', 'blade_in'], ['insert_blade', 'take_B', 'a_first'], ['insert_blade', 'start_B', 'a_first'], ['insert_blade', 'start_A', 'no_bolt'], ['insert_blade', 'withdraw_blade', 'bolts_not_started'], ['insert_blade', 'tighten_A', 'not_started'],
    ['start_A', 'take_A', 'bolt_in_hole'], ['start_A', 'start_A', 'bolt_in_hole'], ['start_A', 'withdraw_blade', 'bolts_not_started'], ['start_A', 'tighten_A', 'bolts_not_started'], ['start_A', 'tighten_B', 'not_started'], ['start_A', 'start_B', 'no_bolt'],
    ['start_B', 'tighten_A', 'blade_in'], ['start_B', 'tighten_B', 'blade_in'], ['start_B', 'start_B', 'bolt_in_hole'], ['start_B', 'insert_blade', 'blade_in'], ['start_B', 'pick', 'plank_unfixed'],
    ['withdraw_blade', 'tighten_B', 'a_first'], ['withdraw_blade', 'withdraw_blade', 'blade_not_in'], ['withdraw_blade', 'insert_blade', 'blade_out'], ['withdraw_blade', 'push_home', 'already_home'],
    ['tighten_A', 'tighten_A', 'already_tight'], ['tighten_A', 'withdraw_blade', 'blade_not_in'], ['tighten_A', 'pick', 'plank_unfixed'],
    ['tighten_B', 'tighten_B', 'not_resting'], ['tighten_B', 'push_home', 'not_resting'], ['tighten_B', 'pick', 'arm_busy'], ['tighten_B', 'lower', 'nothing_held']];
  for (const [at, step, why] of T) { const S = upTo(at), b = snap(S), r = TRY[step](S); ok(refused(r, why) && snap(S) === b, '3 after ' + (at || 'nothing') + ', ' + step + ' is refused (' + why + ') and nothing changes: "' + (r && r.text) + '"'); }
  const tried = {}; T.forEach(t => { tried[t[1]] = 1; }); ok(Object.keys(TRY).every(k => tried[k]), '3 every step has been tried out of order');
  { const S = upTo('bearers'); ok(refused(M.takeBolt(S, 'C'), 'unknown_end') && refused(M.startBolt(S, 'C', W.start), 'unknown_end') && refused(M.tighten(S, 'C', W.tighten), 'unknown_end'), '3 a plank has only bolts A and B'); }
  { const S = upTo('insert_blade'); M.takeBolt(S, 'A'); const b = snap(S); ok(refused(M.takeBolt(S, 'A'), 'driver_full') && refused(M.startBolt(S, 'B', W.start), 'a_first') && snap(S) === b, '3 the driver holds one bolt at a time'); ok(M.boltState(S, P, 'A') === 'driver' && /A in the driver/.test(M.line(S)), '3 a bolt on its way is in the driver, not in the tray and not in the hole'); } }

/* ---- 4 the guide's rules ---- */
{ let S = M.create(); ok(refused(M.seatBearers(S, W.bearers), 'not_set_out') && /stakes and string/.test(M.seatBearers(S, W.bearers).text) && !S.fit.bearers, '4 no bearers before setting out');
  ok(refused(M.setOut(S, { stakes: 3, strings: 2, taut: true, gaugeMm: 1040 }), 'stakes_missing') && refused(M.setOut(S, { stakes: 4, strings: 2, taut: false, gaugeMm: 1040 }), 'string_slack') && refused(M.setOut(S, { stakes: 4, strings: 1, taut: true, gaugeMm: 1040 }), 'string_slack') && refused(M.setOut(S, { stakes: 4, strings: 2, taut: true, gaugeMm: 1080 }), 'wrong_gauge') && refused(M.setOut(S, { stakes: 4, strings: 2, taut: true }), 'wrong_gauge') && !S.fit.setOut, '4 setting out needs four stakes, two taut strings and the gauge width');
  M.setOut(S, W.set_out); ok(refused(M.seatBearers(S, { bearers: 1, onPiles: true, offLineMm: 0 }), 'bearers_missing') && refused(M.seatBearers(S, { bearers: 2, onPiles: false, offLineMm: 0 }), 'bearers_missing') && refused(M.seatBearers(S, { bearers: 2, onPiles: true, offLineMm: 40 }), 'off_line') && !S.fit.bearers, '4 two bearers, on their piles, on the lines');
  /* a failed grip leaves the plank where it was */
  S = upTo('bearers'); const b = snap(S);
  const bads = [[{ gripOffset: .2 }, 'off_balance'], [{ gripOffset: -.2 }, 'off_balance'], [{ padGapA: .02 }, 'no_contact'], [{ padGapB: .02 }, 'no_contact'], [{ locked: false }, 'not_locked'], [{ gripOffset: undefined }, 'not_measured'], [{ battery: undefined }, 'not_measured'], [{ battery: .05 }, 'grip_refused']];
  for (const [d, why] of bads) { const r = M.pick(S, P, Object.assign({}, W.pick, d)); ok(refused(r, why) && snap(S) === b && M.where(S, P).state === 'stock' && S.ledger.reservations().length === 0 && S.ledger.jobs().length === 0, '4 a failed grip (' + why + ') leaves the plank in stock, unreserved: "' + (r && r.text) + '"'); }
  ok(refused(M.pick(S, 'plank-none', W.pick), 'unknown_plank') && refused(M.pick(S, PREV, W.pick), 'not_in_stock'), '4 only a plank in stock can be picked');
  ok(M.pick(S, P, W.pick).ok && M.where(S, P).state === 'held' && M.where(S, P).holder === 'R' && S.ledger.where(P) === 'gripper:R', '4 after a failed grip a good grip still works: custody passes to the robot at the grip');
  ok(refused(M.carry(S, { clear: .02, battery: 1 }), 'not_clear') && refused(M.carry(S, { battery: 1 }), 'not_measured') && M.where(S, P).state === 'held', '4 not carried before it is lifted clear');
  M.carry(S, W.carry); const h = snap(S);
  for (const [d, why] of [[{ contactA: .05 }, 'not_on_both'], [{ contactB: .05 }, 'not_on_both'], [{ gapMm: 20 }, 'no_jaw_clearance'], [{ jawsOpen: false }, 'jaws_closed'], [{ contactA: undefined }, 'not_measured']]) { const r = M.lower(S, Object.assign({}, W.lower, d)); ok(refused(r, why) && snap(S) === h && M.where(S, P).state === 'held', '4 a failed landing (' + why + '): the claw keeps the plank: "' + (r && r.text) + '"'); }
  ok(M.lower(S, W.lower).ok && M.where(S, P).state === 'resting' && S.ledger.where(P) === 'site:jetty:d2' && S.fit.planks[P].gapMm === 60 && M.line(S) === 'Plank: resting on both bearers, gap 60 mm. Blade: in its holder. Bolts: A in the tray, B in the tray.', '4 custody leaves the robot only when the plank rests on both bearers with the jaws open');
  ok(refused(M.pushHome(S, { gapMm: 45 }), 'not_near') && refused(M.pushHome(S, { gapMm: 5 }), 'too_tight') && refused(M.pushHome(S, {}), 'not_measured') && !S.fit.planks[P].home, '4 pushed home means near, and still open enough for the blade');
  M.pushHome(S, W.push_home);
  ok(refused(M.insertBlade(S, { gapMm: 20, depthMm: 60 }), 'gap_not_set') && refused(M.insertBlade(S, { gapMm: B, depthMm: 5 }), 'blade_high') && refused(M.insertBlade(S, { gapMm: B }), 'not_measured') && S.fit.blade.state === 'holder', '4 the blade counts only when it is down and the plank is against it');
  M.insertBlade(S, W.insert_blade); M.takeBolt(S, 'A');
  ok(refused(M.startBolt(S, 'A', { proudMm: 40, offMm: 9 }), 'off_hole') && refused(M.startBolt(S, 'A', { proudMm: 90, offMm: 0 }), 'not_started') && refused(M.startBolt(S, 'A', { proudMm: 2, offMm: 0 }), 'not_started') && refused(M.startBolt(S, 'A', {}), 'not_measured') && M.boltState(S, P, 'A') === 'driver', '4 a bolt is started only over its hole and in its thread');
  M.startBolt(S, 'A', W.start); DO.start_B(S);
  ok(refused(M.withdrawBlade(S, { clearMm: 0 }), 'blade_low') && refused(M.withdrawBlade(S, {}), 'not_measured') && S.fit.blade.state === 'inserted', '4 the blade is withdrawn only when it is clear of the gap');
  M.withdrawBlade(S, W.withdraw_blade);
  ok(refused(M.tighten(S, 'A', { proudMm: 12 }), 'not_flush') && refused(M.tighten(S, 'A', {}), 'not_measured') && M.boltState(S, P, 'A') === 'started', '4 a bolt is tight only when it is down flush');
  /* both bolts needed */
  M.tighten(S, 'A', W.tighten); ok(!M.traversable(S, P) && M.where(S, P).state === 'resting' && S.ledger.where(P) === 'site:jetty:d2', '4 with one bolt tight the plank is NOT walkable and not installed');
  M.tighten(S, 'B', W.tighten); ok(M.traversable(S, P) && S.ledger.where(P) === 'installed:jetty:d2', '4 with both bolts tight it is walkable and installed'); }

/* ---- 5 interrupt after the first bolt, reload, finish only the second ---- */
{ const S0 = upTo('tighten_A'), text = M.snapshot(S0), S = M.restore(text);
  ok(S !== S0 && S.ledger !== S0.ledger && M.snapshot(S) === text, '5 the reload is a new state with the same content');
  ok(M.remaining(S, P).join() === 'tighten_B' && M.remaining(S).join() === 'tighten_B', '5 after the reload only the second bolt remains');
  ok(M.where(S, P).state === 'resting' && M.boltState(S, P, 'A') === 'tight' && M.boltState(S, P, 'B') === 'started' && S.fit.blade.state === 'withdrawn' && S.fit.planks[P].gapMm === B && exactlyOnce(S), '5 the plank is where it was: resting at d2, A tight, B started, blade out, gap kept, recorded once');
  ok(refused(M.tighten(S, 'A', W.tighten), 'already_tight') && refused(M.pick(S, P, W.pick), 'plank_unfixed') && refused(M.takeBolt(S, 'A'), 'bolt_in_hole') && refused(M.insertBlade(S, W.insert_blade), 'blade_out'), '5 nothing already done can be done again');
  const n0 = S.fit.log.length; ok(M.tighten(S, 'B', W.tighten).ok && M.traversable(S, P) && S.fit.log.length === n0 + 1 && S.fit.log[n0].step === 'tighten_B', '5 one step (tighten B) finishes it');
  ok(M.where(S0, P).state === 'resting' && !M.traversable(S0, P), '5 (the state saved from is untouched)');
  /* reload at each transfer of custody: the piece exists exactly once */
  let all = true; for (const s of ['pick', 'carry', 'lower', 'tighten_B']) { const A = upTo(s), R = M.restore(M.snapshot(A)); if (!exactlyOnce(R) || M.where(R, P).place !== M.where(A, P).place || R.ledger.items().filter(it => it.kind === 'plank').length !== 2 || M.remaining(R, P).join() !== M.remaining(A, P).join()) all = false; }
  ok(all, '5 reloaded at each transfer (grip, carry, release, install) the plank exists exactly once, in the same place, with the same steps left');
  { const A = upTo('insert_blade'); M.takeBolt(A, 'A'); const R = M.restore(M.snapshot(A)); ok(R.fit.driver === A.fit.driver && M.boltState(R, P, 'A') === 'driver' && M.trayBolts(R).length === 1 && M.startBolt(R, 'A', W.start).ok, '5 reloaded with a bolt in the driver, the bolt is still in the driver (one bolt, one place)'); } }

/* ---- 6 a corrupt save is rejected ---- */
{ const good = () => JSON.parse(M.snapshot(upTo('tighten_A'))), rej = (name, f, base) => { const o = base ? base() : good(); f(o); let threw = false, msg = ''; try { M.restore(JSON.stringify(o)); } catch (e) { threw = true; msg = e.message; } ok(threw && /^jetty fit: /.test(msg), '6 rejected in words, not by a crash: ' + name + (threw ? ' ("' + msg.slice(0, 70) + '")' : '')); };
  for (const t of ['', 'not json', '{}', 'null', '[1,2]', '{"v":1,"kind":"jetty_fit"}']) { let threw = false; try { M.restore(t); } catch (e) { threw = true; } ok(threw, '6 rejected: the text ' + JSON.stringify(t)); }
  let threw = false; try { M.restore({ v: 1 }); } catch (e) { threw = true; } ok(threw, '6 rejected: something that is not text');
  rej('wrong version', o => { o.v = 2; }); rej('wrong kind', o => { o.kind = 'road'; });
  rej('the plank in two places (a second ledger item)', o => { o.custody.items.push({ id: P, kind: 'plank', mass: 13.4, place: 'yard_bay' }); });
  rej('the plank gone from the ledger', o => { o.custody.items = o.custody.items.filter(it => it.id !== P); });
  rej('the plank moved back to stock in the ledger only', o => { o.custody.items.find(it => it.id === P).place = 'yard_bay'; });
  rej('the plank marked installed with one bolt tight', o => { o.custody.items.find(it => it.id === P).place = 'installed:jetty:d2'; });
  rej('a plank only the ledger knows', o => { o.custody.items.push({ id: 'plank-x', kind: 'plank', mass: 13.4, place: 'yard_bay' }); });
  rej('a plank only this file knows', o => { o.fit.planks.ghost = { mark: 'plain', slot: null, contactA: false, contactB: false, gapMm: null, home: false, carried: false }; });
  rej('the plank at another place than the ledger says', o => { o.fit.planks[P].slot = 'd3'; });
  rej('a support contact missing', o => { o.fit.planks[P].contactB = false; });
  rej('the gap missing', o => { o.fit.planks[P].gapMm = null; });
  rej('B tight before A', o => { o.fit.bolts['bolt-1'].turn = 'started'; o.fit.bolts['bolt-2'].turn = 'tight'; });
  rej('two bolts in one hole', o => { o.fit.bolts['bolt-2'].place = o.fit.bolts['bolt-1'].place; });
  rej('a bolt nowhere', o => { o.fit.bolts['bolt-2'].place = 'pocket'; });
  rej('a bolt in the tray but turned', o => { o.fit.bolts['bolt-2'] = { place: 'tray', turn: 'started' }; });
  rej('a bolt in a hole but not turned', o => { o.fit.bolts['bolt-2'].turn = null; });
  rej('a bolt in a driver that does not hold it', o => { o.fit.bolts['bolt-2'] = { place: 'driver', turn: null }; });
  rej('a bolt in a plank still in stock', o => { o.fit.bolts['bolt-1'].place = 'plank:plank-knot:A'; }, () => JSON.parse(M.snapshot(upTo('bearers'))));
  rej('the blade in with a tight bolt', o => { o.fit.blade = { state: 'inserted', at: P }; });
  rej('the blade nowhere', o => { o.fit.blade.state = 'lost'; });
  rej('the blade out but pointing at a plank', o => { o.fit.blade.at = P; }, () => JSON.parse(M.snapshot(upTo('bearers'))));
  rej('the blade in a gap that is not its thickness', o => { o.fit.planks[P].gapMm = 30; }, () => JSON.parse(M.snapshot(upTo('insert_blade'))));
  rej('one bolt started, no blade', o => { o.fit.blade = { state: 'holder', at: null }; }, () => JSON.parse(M.snapshot(upTo('start_A'))));
  rej('bearers without setting out', o => { o.fit.setOut = false; });
  rej('a log with a line missing', o => { o.fit.log.splice(2, 1); }); rej('a log with a gap in its numbers', o => { o.fit.log[2].n = 9; });
  rej('a log shorter than its counter', o => { o.fit.seq += 1; });
  rej('no job for a plank being fitted', o => { o.fit.job = null; });
  rej('a job that is not in the ledger', o => { o.fit.job = 'fit-99-x'; });
  rej('a held plank with fitting marks', o => { o.fit.planks[P].home = true; }, () => JSON.parse(M.snapshot(upTo('pick'))));
  rej('a plank in stock marked carried', o => { o.fit.planks[P].carried = true; }, () => JSON.parse(M.snapshot(upTo('bearers'))));
  rej('a plank resting with no bearers', o => { o.fit.bearers = false; });
  rej('seated with the wrong gap', o => { o.fit.planks[P].gapMm = 40; }, () => JSON.parse(M.snapshot(upTo('tighten_B'))));
  rej('seated in the ledger, bolt B only started here', o => { o.fit.bolts['bolt-2'].turn = 'started'; }, () => JSON.parse(M.snapshot(upTo('tighten_B'))));
  rej('the deck places changed', o => { o.fit.slots = ['d1', 'd2']; });
  rej('another robot', o => { o.fit.robot = 'Q'; }); rej('another robot, before any job', o => { o.fit.robot = 'Q'; }, () => JSON.parse(M.snapshot(upTo('bearers'))));
  rej('two tight bolts but recorded only resting', o => { o.custody.items.find(it => it.id === P).place = 'site:jetty:d2'; }, () => JSON.parse(M.snapshot(upTo('tighten_B'))));
  rej('the driver says another bolt than the one in it', o => { o.fit.driver = 'bolt-2'; }, () => { const A = upTo('insert_blade'); M.takeBolt(A, 'A'); return JSON.parse(M.snapshot(A)); });
  rej('a gap that is not a number', o => { o.fit.planks[P].gapMm = 'wide'; });
  rej('the custody ledger damaged', o => { o.custody.items[0].mass = -1; });
  rej('a bad plank record', o => { o.fit.planks[P].home = 'yes'; });
  rej('the driver flag with no bolt in it', o => { o.fit.driver = 'bolt-2'; o.fit.driverFor = P + ':B'; });
  { const A = upTo('tighten_A'); A.fit.planks[P].slot = 'd3'; let t2 = false; try { M.snapshot(A); } catch (e) { t2 = /^jetty fit: /.test(e.message); } ok(t2, '6 a state that fails its audit cannot be saved at all'); }
  { const o = good(); let fine = true; try { M.restore(JSON.stringify(o)); } catch (e) { fine = false; } ok(fine, '6 (the untouched save is accepted)'); } }

/* ---- 7 out of planks: the job is plainly unfinished ---- */
{ const S = upTo('tighten_B'); M.stow(S, W.stow);
  const b = snap(S), r = M.pick(S, P, W.pick); ok(refused(r, 'out_of_planks') && /no planks left/.test(r.text) && /unfinished/.test(r.text), '7 with the stock empty the pick is refused: "' + r.text + '"');
  ok(refused(M.pick(S, null, W.pick), 'out_of_planks') && M.nextPlank(S) === null && M.stockList(S).length === 0 && snap(S) === b, '7 there is no next plank and nothing changes');
  const u = M.unfinished(S); ok(u.exposed === true && u.open.join() === 'd3,d4' && u.stock === 0 && /bearer ends stay bare/.test(u.text) && /stops here/.test(u.text) && !M.finished(S), '7 the job says so: "' + u.text + '"');
  ok(M.traversable(S, P) && M.traversable(S, PREV) && M.slotOf(S, 'd3') === null, '7 the two fixed planks stay walkable; d3 has nothing on it');
  let threw = false; try { S.ledger.advanceStage({ buildId: 'jetty', cause: 'test' }); } catch (e) { threw = true; } ok(threw, '7 the custody ledger will not call the deck stage complete either');
  /* with planks enough the whole deck is finished */
  const S2 = M.create({ slots: 3, bolts: 4, stock: [{ id: P, mark: 'knot' }, { id: 'plank-2' }] }); for (const s of M.ORDER) DO[s](S2); M.stow(S2, W.stow);
  ok(M.nextPlank(S2) === 'plank-2' && M.nextSlot(S2) === 'd3' && !M.finished(S2) && /stops here/.test(M.unfinished(S2).text) === false, '7 (a second plank in stock: the next place is d3, and the job does not say it stops)');
  const steps = ['pick', 'carry', 'lower', 'push_home', 'insert_blade', 'start_A', 'start_B', 'withdraw_blade', 'tighten_A', 'tighten_B']; let good = true; const D2 = Object.assign({}, DO, { pick: S => M.pick(S, 'plank-2', W.pick) }); for (const s of steps) if (!D2[s](S2).ok) good = false;
  ok(good && M.finished(S2) && M.unfinished(S2).exposed === false && M.where(S2, 'plank-2').slot === 'd3' && M.trayBolts(S2).length === 0 && exactlyOnce(S2), '7 a second plank fits the same way at d3 and then the deck is finished');
  ok(refused(M.pick(S2, P, W.pick), 'arm_busy') && M.stow(S2, W.stow).ok && refused(M.pick(S2, P, W.pick), 'deck_full'), '7 a full deck takes no more planks');
  /* out of bolts */
  const S3 = M.create({ bolts: 1 }); for (const s of ['set_out', 'bearers', 'pick', 'carry', 'lower', 'push_home', 'insert_blade', 'start_A']) DO[s](S3); ok(refused(M.takeBolt(S3, 'B'), 'no_bolts') && !M.traversable(S3, P), '7 with one bolt the plank cannot be made walkable: "' + M.takeBolt(S3, 'B').text + '"');
  ok(refused(M.stow(S3, W.stow), 'plank_unfixed'), '7 and the arm is not put away over an unfixed plank'); }

console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
