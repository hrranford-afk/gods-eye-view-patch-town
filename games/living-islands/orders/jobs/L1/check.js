#!/usr/bin/env node
/* L1 PTO checker. Run from games/living-islands:  node orders/jobs/L1/check.js
   DO NOT EDIT. It tests pto/pto_model.js through its API with its own scenarios and a fixed-seed random walk
   compared step by step with the rules in orders/jobs/L1/README.md. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const L = require('../lib.js');
const H = L.harness('L1 PTO');
const M = L.load(H, 'pto/pto_model.js', ['create', 'act', 'view', 'history']);
if (!M) H.finish();

const STATES = ['free', 'reversing', 'seated', 'sleeve_locked', 'feet_locked', 'clutch_in', 'running', 'clutch_out', 'shaft_stopped', 'sleeve_unlocked', 'feet_unlocked'];
const RATIO = { saw: 5.5, drill: 2, drum: 1 / 27 };
const MOVES = { reverse_in: ['free', 'reversing'], seat: ['reversing', 'seated'], lock_sleeve: ['seated', 'sleeve_locked'], lock_feet: ['sleeve_locked', 'feet_locked'],
  clutch_in: ['feet_locked', 'clutch_in'], run: ['clutch_in', 'running'], stop_shaft: ['clutch_out', 'shaft_stopped'], unlock_sleeve: ['shaft_stopped', 'sleeve_unlocked'],
  unlock_feet: ['sleeve_unlocked', 'feet_unlocked'], drive_away: ['feet_unlocked', 'free'] };
const TURNING = ['clutch_in', 'running', 'clutch_out'];
const FIT_OK = ['seated', 'sleeve_locked', 'feet_locked', 'shaft_stopped'];

/* ---------- the checker's own copy of the rules (the oracle) ---------- */
function oNew() { return { state: 'free', tool: null, guard: true, load: 0, cycles: 0, hist: [] }; }
function oAct(o, a, arg) {
  const turning = TURNING.includes(o.state);
  if (a === 'fit_tool') { if (!FIT_OK.includes(o.state)) return false; if (!(arg === null || Object.prototype.hasOwnProperty.call(RATIO, arg))) return false; o.tool = arg; o.hist.push(a); return true; }
  if (a === 'guard_off' || a === 'guard_on') { if (turning) return false; const want = a === 'guard_on'; if (o.guard === want) return false; o.guard = want; o.hist.push(a); return true; }
  if (a === 'clutch_out') { if (o.state !== 'clutch_in' && o.state !== 'running') return false; o.state = 'clutch_out'; o.load = 0; o.hist.push(a); return true; }
  const m = MOVES[a]; if (!m || o.state !== m[0]) return false;
  if (a === 'run') {
    if (!o.guard || !o.tool) return false;
    const w = arg && arg.load_W; if (typeof w !== 'number' || !Number.isFinite(w) || w <= 0 || w > 400) return false;
    if (o.tool === 'saw') { const f = arg.feed_mm_s; if (typeof f !== 'number' || !Number.isFinite(f) || f <= 0 || f > 5) return false; }
    o.load = w;
  }
  o.state = m[1]; if (a === 'drive_away') o.cycles++; o.hist.push(a); return true;
}
function oView(o) {
  const turning = TURNING.includes(o.state), trpm = turning && o.tool ? 540 * RATIO[o.tool] : 0, p = o.state === 'running' ? o.load : 0;
  return { state: o.state, tool: o.tool, guard_on: o.guard, shaft_turning: turning, shaft_rpm: turning ? 540 : 0, tool_rpm: trpm, power_W: p, torque_Nm: p ? p / (trpm * 2 * Math.PI / 60) : 0, cycles: o.cycles };
}
function sameView(v, w) {
  if (!v || typeof v !== 'object') return 'view() returned nothing';
  for (const k of Object.keys(w)) {
    if (typeof w[k] === 'number') { if (!L.near(v[k], w[k], 1e-6 * Math.max(1, Math.abs(w[k])))) return k + ' is ' + v[k] + ', should be ' + w[k]; }
    else if (v[k] !== w[k]) return k + ' is ' + JSON.stringify(v[k]) + ', should be ' + JSON.stringify(w[k]);
  }
  return null;
}
const ACTIONS = ['reverse_in', 'seat', 'lock_sleeve', 'lock_feet', 'clutch_in', 'run', 'clutch_out', 'stop_shaft', 'unlock_sleeve', 'unlock_feet', 'drive_away', 'fit_tool', 'guard_off', 'guard_on', 'jump', 'fly_away'];
function tryAct(s, o, a, arg, label) {
  const before = L.snap(s), hb = JSON.stringify(M.history(s));
  const r = M.act(s, a, arg);
  const want = oAct(o, a, arg);
  if (want) { if (!H.check(L.accepted(r), label + ': ' + a + ' ' + JSON.stringify(arg) + ' is allowed in this state')) return false; }
  else {
    if (!H.check(L.refused(r), label + ': ' + a + ' ' + JSON.stringify(arg) + ' must be refused with { ok:false, why }')) return false;
    if (!H.check(L.snap(s) === before && JSON.stringify(M.history(s)) === hb, label + ': a refused ' + a + ' changes nothing')) return false;
  }
  const d = sameView(M.view(s), oView(o));
  if (!H.check(!d, label + ': view() after ' + a + (d ? ' -> ' + d : ''))) return false;
  return H.check(JSON.stringify(M.history(s)) === JSON.stringify(o.hist), label + ': history() lists the accepted actions');
}

/* ---------- 1. numbers ---------- */
H.part('numbers', () => {
  H.check(M.PTO && M.PTO.power_W === 400 && M.PTO.shaft_rpm === 540, 'PTO = { power_W: 400, shaft_rpm: 540 }');
  H.check(M.TOOLS && M.TOOLS.saw && M.TOOLS.saw.ratio === 5.5 && M.TOOLS.saw.max_feed_mm_s === 5 && M.TOOLS.drill.ratio === 2 && L.near(M.TOOLS.drum.ratio, 1 / 27), 'TOOLS ratios saw 5.5 (feed 5), drill 2, drum 1/27');
  H.check(Array.isArray(M.STATES) && M.STATES.join() === STATES.join(), 'STATES list in the right order');
  const s = M.create(), v = M.view(s);
  H.check(!sameView(v, oView(oNew())), 'a new state: free, guard on, no tool, nothing turning');
  H.check(Array.isArray(M.history(s)) && M.history(s).length === 0, 'a new state has an empty history');
  H.check(M.create() !== M.create() && L.snap(M.create()) === L.snap(M.create()), 'create() makes a fresh state each time');
});

/* ---------- 2. the full happy path with each tool ---------- */
const PATH = ['reverse_in', 'seat', 'lock_sleeve', 'lock_feet', 'clutch_in', 'run', 'clutch_out', 'stop_shaft', 'unlock_sleeve', 'unlock_feet', 'drive_away'];
H.part('happy path', () => {
  for (const [tool, run] of [['saw', { load_W: 400, feed_mm_s: 5 }], ['drill', { load_W: 250 }], ['drum', { load_W: 399.5 }]]) {
    const s = M.create(), o = oNew();
    for (const a of PATH) {
      if (a === 'clutch_in') { tryAct(s, o, 'fit_tool', tool, 'path ' + tool); }
      tryAct(s, o, a, a === 'run' ? run : undefined, 'path ' + tool);
    }
    H.check(M.view(s).cycles === 1 && M.view(s).state === 'free', 'path ' + tool + ': back to free with cycles 1');
  }
  const s = M.create(); for (const a of PATH.slice(0, 5)) M.act(s, a); M.act(s, 'clutch_out'); M.act(s, 'stop_shaft');
  M.act(s, 'fit_tool', 'saw'); M.act(s, 'unlock_sleeve'); M.act(s, 'unlock_feet');
  H.check(M.view(s).state === 'feet_unlocked', 'clutch out straight after clutch in (never ran) is allowed');
  const t = M.create(); for (const a of PATH.slice(0, 4)) M.act(t, a); M.act(t, 'fit_tool', 'saw'); M.act(t, 'clutch_in'); M.act(t, 'run', { load_W: 400, feed_mm_s: 5 });
  H.check(L.near(M.view(t).torque_Nm, 400 / (2970 * 2 * Math.PI / 60), 1e-9) && L.near(M.view(t).tool_rpm, 2970, 1e-9), 'saw at 400 W: 2970 rpm and 1.286 Nm');
});

/* ---------- 3. every named refusal ---------- */
function at(stateName, tool, guardOff) {
  const s = M.create(), o = oNew();
  for (const a of PATH) {
    if (o.state === stateName) break;
    if (a === 'clutch_in') { if (tool) { M.act(s, 'fit_tool', tool); oAct(o, 'fit_tool', tool); } if (guardOff) { M.act(s, 'guard_off'); oAct(o, 'guard_off'); } }
    const arg = a === 'run' ? { load_W: 100, feed_mm_s: 2 } : undefined;
    M.act(s, a, arg); oAct(o, a, arg);
  }
  return [s, o];
}
H.part('refusals', () => {
  let [s, o] = at('seated', 'saw'); tryAct(s, o, 'clutch_in', undefined, 'clutch in before the sleeve is locked');
  [s, o] = at('sleeve_locked', 'saw'); tryAct(s, o, 'clutch_in', undefined, 'clutch in before the feet are locked');
  [s, o] = at('reversing'); tryAct(s, o, 'clutch_in', undefined, 'clutch in while reversing');
  for (const st of ['clutch_in', 'running', 'clutch_out']) { [s, o] = at(st, 'drill'); tryAct(s, o, 'unlock_sleeve', undefined, 'unlock the sleeve while the shaft turns (' + st + ')'); tryAct(s, o, 'guard_off', undefined, 'guard off while the shaft turns (' + st + ')'); tryAct(s, o, 'fit_tool', 'saw', 'change tool while the shaft turns (' + st + ')'); }
  for (const st of ['sleeve_locked', 'feet_locked', 'running', 'shaft_stopped', 'sleeve_unlocked', 'seated']) { [s, o] = at(st, 'drill'); tryAct(s, o, 'drive_away', undefined, 'drive away while still docked (' + st + ')'); }
  [s, o] = at('clutch_in', 'saw', true); tryAct(s, o, 'run', { load_W: 100, feed_mm_s: 2 }, 'run with the belt guard off');
  [s, o] = at('clutch_in', null); tryAct(s, o, 'run', { load_W: 100 }, 'run with no tool fitted');
  for (const w of [400.01, 401, 800, 0, -5, NaN, Infinity, '200', null]) { [s, o] = at('clutch_in', 'drill'); tryAct(s, o, 'run', { load_W: w }, 'run the drill at load ' + w + ' W'); }
  for (const f of [0, 5.01, 20, -1, undefined, '3']) { [s, o] = at('clutch_in', 'saw'); tryAct(s, o, 'run', { load_W: 300, feed_mm_s: f }, 'saw feed ' + f + ' mm/s'); }
  [s, o] = at('clutch_in', 'drum'); tryAct(s, o, 'run', undefined, 'run with no load given');
  [s, o] = at('free'); tryAct(s, o, 'fit_tool', 'saw', 'fit a tool while not docked');
  [s, o] = at('feet_locked'); tryAct(s, o, 'fit_tool', 'grinder', 'fit an unknown tool');
  [s, o] = at('feet_locked'); tryAct(s, o, 'guard_on', undefined, 'guard on when already on');
  [s, o] = at('feet_locked'); tryAct(s, o, 'teleport', undefined, 'an unknown action');
  [s, o] = at('free'); tryAct(s, o, 'unlock_feet', undefined, 'unlock feet while free');
  [s, o] = at('seated'); tryAct(s, o, 'lock_feet', undefined, 'lock feet before the sleeve');
  for (const bad of [null, undefined, 42, 'free', {}]) { let r; try { r = M.act(bad, 'reverse_in'); } catch (e) { r = null; } H.check(L.refused(r), 'act on a bad state (' + JSON.stringify(bad) + ') is refused, never throws'); }
});

/* ---------- 4. fixed-seed random walks against the oracle ---------- */
H.part('random walks', () => {
  const R = L.rng(20261207);
  for (let w = 0; w < 300; w++) {
    const s = M.create(), o = oNew();
    let okAll = true;
    for (let i = 0; i < 40 && okAll; i++) {
      /* mostly the right next action, sometimes a wrong one */
      let a = R() < 0.55 ? (Object.keys(MOVES).find(k => MOVES[k][0] === o.state) || 'clutch_out') : R.pick(ACTIONS);
      if (R() < 0.15) a = R.pick(['fit_tool', 'guard_off', 'guard_on', 'clutch_out']);
      let arg;
      if (a === 'fit_tool') arg = R.pick(['saw', 'drill', 'drum', null, 'hammer']);
      if (a === 'run') arg = { load_W: R.pick([R.range(1, 400), R.range(400, 900), 400, 0, -R()]), feed_mm_s: R.pick([R.range(0.1, 5), R.range(5.001, 30), 5, 0, undefined]) };
      const before = L.snap(s);
      const r = M.act(s, a, arg), want = oAct(o, a, arg);
      if (want !== L.accepted(r) || (!want && (!L.refused(r) || L.snap(s) !== before))) { okAll = H.check(false, 'random walk ' + w + ' step ' + i + ': ' + a + ' ' + JSON.stringify(arg) + ' in state ' + (want ? 'should be allowed' : 'should be refused and change nothing')); break; }
      const d = sameView(M.view(s), oView(o)); if (d) { okAll = H.check(false, 'random walk ' + w + ' step ' + i + ' after ' + a + ': ' + d); break; }
      if (JSON.stringify(M.history(s)) !== JSON.stringify(o.hist)) { okAll = H.check(false, 'random walk ' + w + ' step ' + i + ': history wrong'); break; }
      const copy = JSON.parse(JSON.stringify(s)); if (sameView(M.view(copy), oView(o))) { okAll = H.check(false, 'random walk ' + w + ': a JSON copy of the state must read the same'); break; }
    }
    if (okAll) H.check(true, '300 fixed-seed random walks of 40 actions match the rules');
  }
});

/* ---------- 5. own tests ---------- */
H.part('own tests', () => L.ownTests(H, 'pto/tests/test_pto.js', 'pto/pto_model.js', 40));
H.finish();
