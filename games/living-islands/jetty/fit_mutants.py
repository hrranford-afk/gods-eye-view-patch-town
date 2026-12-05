#!/usr/bin/env python3
"""Mutant check for jetty/fit_model.js (jetty by fitting: one plank, two bearers, two bolts, a spacer blade). Copies jetty/, custody/ and grip/ to a temp dir, applies one
deliberate break at a time to the model, and demands a plain 'FAIL:' line from the test (tests/test_fit.js). Every mutant must be caught, or be named in SURVIVORS below with the reason.
A mutant whose old text is not in the model exactly once is STALE: the run ends with exit 2 (a stale pattern proves nothing).
Run: python3 jetty/fit_mutants.py [-v] [name ...]        python3 jetty/fit_mutants.py --stale-selftest   (must exit 2)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# (name, old text (must occur exactly once), new text)
M = [
 # ---- the tables ----
 ('order_bolts_before_blade', "'push_home', 'insert_blade', 'start_A', 'start_B', 'withdraw_blade',", "'push_home', 'start_A', 'start_B', 'insert_blade', 'withdraw_blade',"),
 ('blade_thicker', "BLADE_MM: 14,", "BLADE_MM: 18,"),
 ('own_plank_table', "const SHAPE = GM.SHAPES.planks;", "const SHAPE = Object.assign({}, GM.SHAPES.planks);"),
 ('own_grip_tolerance', "GRIP_OFF: CU.ANCHOR_TOL,", "GRIP_OFF: .25,"),
 ('own_contact_number', "PAD_GAP: GM.C.CONTACT,", "PAD_GAP: .05,"),
 ('other_tool', "const TOOL = 'grapple';", "const TOOL = 'fork';"),
 ('capacity_made_up', "CAPACITY: GM.TOOLS.grapple.maxMass, BUILD", "CAPACITY: 400, BUILD"),
 # ---- create ----
 ('previous_not_fixed', "  L.install({ itemId: prev, completionId: 'given-' + prev,", "  if (false) L.install({ itemId: prev, completionId: 'given-' + prev,"),
 ('previous_no_bolts', "F.bolts['bolt-' + prev + '-A'] = { place: 'plank:' + prev + ':A', turn: 'tight' };", "F.bolts['bolt-' + prev + '-A'] = { place: 'plank:' + prev + ':A', turn: 'started' };"),
 ('mark_lost', "mark: p.mark || 'plain', slot: null,", "mark: 'plain', slot: null,"),
 ('three_bolts_in_tray', "const nb = o.bolts === undefined ? 2 : o.bolts;", "const nb = o.bolts === undefined ? 3 : o.bolts;"),
 ('blade_starts_inserted', "driver: null, blade: { state: 'holder', at: null }, job: null,", "driver: null, blade: { state: 'withdrawn', at: null }, job: null,"),
 # ---- reading ----
 ('held_reads_as_stock', "if (q[0] === 'gripper') return { state: 'held', holder: q[1], place: pl };", "if (q[0] === 'gripper') return { state: 'stock', holder: q[1], place: pl };"),
 ('resting_reads_as_seated', "if (q[0] === 'site') return { state: 'resting', slot: q[2], place: pl };", "if (q[0] === 'site') return { state: 'seated', slot: q[2], place: pl };"),
 ('count_always_one', "function count(S, id) { return S.ledger.items().filter(it => it.id === id).length; }", "function count(S, id) { return 1; }"),
 ('traversable_one_bolt', "return !!w && w.state === 'seated' && boltState(S, id, 'A') === 'tight' && boltState(S, id, 'B') === 'tight'; }", "return !!w && (w.state === 'seated' || boltState(S, id, 'A') === 'tight'); }"),
 ('traversable_when_resting', "return !!w && w.state === 'seated' && boltState(S, id, 'A') === 'tight'", "return !!w && boltState(S, id, 'A') === 'tight'"),
 ('remaining_forgets_second_bolt', "if (a !== 'tight') out.push('tighten_A'); if (b !== 'tight') out.push('tighten_B');", "if (a !== 'tight') { out.push('tighten_A'); out.push('tighten_B'); }"),
 ('remaining_repeats_first_bolt', "if (a !== 'tight') out.push('tighten_A'); if (b !== 'tight')", "if (a !== 'tight' || b !== 'tight') out.push('tighten_A'); if (b !== 'tight')"),
 ('remaining_repeats_blade', "if (w !== 'seated' && !hole(a) && !hole(b) && !(F.blade.state === 'inserted' && F.blade.at === id)) out.push('insert_blade');", "if (w !== 'seated') out.push('insert_blade');"),
 ('remaining_forgets_carry', "if (w === 'stock' || (w === 'held' && !p.carried)) out.push('carry');", "if (w === 'stock') out.push('carry');"),
 ('finished_any_plank', "function finished(S) { return S.fit.slots.every(", "function finished(S) { return S.fit.slots.some("),
 ('unfinished_silent', "' no plank: the bearer ends stay bare.' + (stock === 0 ? ' There are no planks left in stock. The job stops here, unfinished.' : '') };", "' no plank.' };"),
 ('unfinished_always_stops', "(stock === 0 ? ' There are no planks left in stock. The job stops here, unfinished.' : '')", "' There are no planks left in stock. The job stops here, unfinished.'"),
 ('exposed_never', "return { open, exposed: open.length > 0, stock,", "return { open, exposed: false, stock,"),
 ('line_hides_driver', "const BOLT_WORD = { tray: 'in the tray', driver: 'in the driver',", "const BOLT_WORD = { tray: 'in the tray', driver: 'in the tray',"),
 ('line_walkable_early', "'resting on both bearers' + (p.gapMm !== null ? ', gap ' + mm(p.gapMm) : '')", "'resting on both bearers, safe to walk on'"),
 # ---- set out and bearers ----
 ('bearers_before_set_out', "  const F = S.fit; if (!F.setOut) return no('not_set_out', 'Set out the lines first: stakes and string. No pile or bearer goes in before that.');\n", "  const F = S.fit;\n"),
 ('set_out_three_stakes', "if (!w || w.stakes !== 4) return no('stakes_missing',", "if (!w || w.stakes < 3) return no('stakes_missing',"),
 ('set_out_slack_string', "if (w.strings !== 2 || w.taut !== true) return no('string_slack',", "if (w.strings !== 2) return no('string_slack',"),
 ('set_out_one_string', "if (w.strings !== 2 || w.taut !== true) return no('string_slack',", "if (w.taut !== true) return no('string_slack',"),
 ('set_out_any_gauge', "if (!num(w.gaugeMm) || Math.abs(w.gaugeMm - C.GAUGE_MM) > C.GAUGE_TOL_MM) return no('wrong_gauge',", "if (!num(w.gaugeMm)) return no('wrong_gauge',"),
 ('set_out_twice', "if (F.setOut) return no('already_set_out', 'The lines are already set out.');", ""),
 ('one_bearer_enough', "if (!w || w.bearers !== 2 || w.onPiles !== true) return no('bearers_missing',", "if (!w || w.bearers < 1 || w.onPiles !== true) return no('bearers_missing',"),
 ('bearer_off_line', "if (!num(w.offLineMm) || w.offLineMm > C.GAUGE_TOL_MM) return no('off_line', 'A bearer is off its string line.');", ""),
 # ---- pick ----
 ('pick_without_bearers', "if (!F.bearers) return no('no_bearers',", "if (false) return no('no_bearers',"),
 ('pick_two_planks', "if (heldBy(S)) return no('claw_full', 'The claw already holds a plank.');", ""),
 ('pick_over_unfixed', "  if (resting(S)) return no('plank_unfixed', 'Bolt down the plank on the bearers first.');\n  if (jobOpen(S))", "  if (jobOpen(S))"),
 ('pick_out_of_planks_silent', "if (stockList(S).length === 0) return no('out_of_planks', 'There are no planks left in stock. The job stops here, unfinished.');", "if (stockList(S).length === 0) return no('unknown_plank', 'There is no such plank.');"),
 ('pick_off_balance', "if (Math.abs(w.gripOffset) > C.GRIP_OFF) return no('off_balance',", "if (w.gripOffset > C.GRIP_OFF) return no('off_balance',"),
 ('pick_one_pad', "if (w.padGapA > C.PAD_GAP || w.padGapB > C.PAD_GAP) return no('no_contact',", "if (w.padGapA > C.PAD_GAP && w.padGapB > C.PAD_GAP) return no('no_contact',"),
 ('pick_unlocked', "  if (w.locked !== true) return no('not_locked', 'The claw has not locked. The plank stays where it is.');\n", ""),
 ('failed_grip_keeps_reservation', "try { f(S.ledger); return null; } catch (e) { S.ledger = CU.restoreLedger(before); return no(why, String(e && e.message || e)); }", "try { f(S.ledger); return null; } catch (e) { return no(why, String(e && e.message || e)); }"),
 ('pick_skips_ledger_transfer', "    L.advance({ jobId: job, phase: 'transfer', witness: { poseContinuous: true, capacityOk: true, stable: true, battery: w.battery }, cause: 'the claw holds the plank' });\n", ""),
 ('pick_from_anywhere', "if (where(S, id).state !== 'stock') return no('not_in_stock', 'That plank is not in stock.');", ""),
 ('pick_full_deck', "  if (!nextSlot(S)) return no('deck_full', 'Every place already has its plank.');\n", ""),
 # ---- carry and lower ----
 ('carry_not_clear', "if (w.clear < C.LIFT_CLEAR) return no('not_clear',", "if (w.clear < 0) return no('not_clear',"),
 ('carry_twice', "if (F.planks[id].carried) return no('already_carried', 'The plank is already over the bearers.');", ""),
 ('lower_without_carry', "const p = F.planks[id]; if (!p.carried) return no('not_carried', 'Carry the plank over the bearers first.');", "const p = F.planks[id];"),
 ('lower_on_one_bearer', "if (w.contactA > C.REST_TOL || w.contactB > C.REST_TOL) return no('not_on_both',", "if (w.contactA > C.REST_TOL && w.contactB > C.REST_TOL) return no('not_on_both',"),
 ('lower_no_clearance', "if (w.gapMm < C.JAW_CLEAR_MM) return no('no_jaw_clearance',", "if (w.gapMm < 0) return no('no_jaw_clearance',"),
 ('release_with_jaws_shut', "  if (w.jawsOpen !== true) return no('jaws_closed', 'The jaws have not opened. The claw keeps hold.');\n", ""),
 ('lower_forgets_contact', "p.slot = where(S, id).slot; p.contactA = true; p.contactB = true; p.gapMm = w.gapMm;", "p.slot = where(S, id).slot; p.contactA = true; p.contactB = false; p.gapMm = w.gapMm;"),
 ('lower_forgets_gap', "p.contactB = true; p.gapMm = w.gapMm; p.home = false;", "p.contactB = true; p.gapMm = 0; p.home = false;"),
 # ---- push home and blade ----
 ('push_not_near', "if (w.gapMm > C.NEAR_MAX_MM) return no('not_near',", "if (w.gapMm > 500) return no('not_near',"),
 ('push_too_tight', "if (w.gapMm < C.BLADE_MM) return no('too_tight',", "if (w.gapMm < 0) return no('too_tight',"),
 ('push_twice', "const p = F.planks[id]; if (p.home) return no('already_home', 'The plank is already pushed home.');", "const p = F.planks[id];"),
 ('blade_before_home', "const p = F.planks[id]; if (!p.home) return no('not_home', 'Push the plank home first.');\n  if (F.blade.state === 'inserted')", "const p = F.planks[id];\n  if (F.blade.state === 'inserted')"),
 ('blade_twice', "if (F.blade.state !== 'holder') return no('blade_out', 'The gap was already set and the blade withdrawn.');", ""),
 ('blade_not_down', "if (w.depthMm < 20) return no('blade_high', 'The blade is not down in the gap.');", ""),
 ('blade_gap_unchecked', "if (Math.abs(w.gapMm - C.BLADE_MM) > C.GAP_TOL_MM) return no('gap_not_set',", "if (false) return no('gap_not_set',"),
 # ---- bolts ----
 ('take_two_bolts', "if (F.driver) return no('driver_full', 'The driver already holds a bolt.');", ""),
 ('take_b_first', "  if (end === 'B' && !boltIn(S, id, 'A')) return no('a_first', 'Start bolt A first.');\n  const b = trayBolts(S)[0];", "  const b = trayBolts(S)[0];"),
 ('take_before_blade', "  if (!(F.blade.state === 'inserted' && F.blade.at === id)) return no('gap_not_set', 'Set the gap with the blade before any bolt goes in.');\n  if (end === 'B' && !boltIn(S, id, 'A')) return no('a_first', 'Start bolt A first.');\n  const b = trayBolts(S)[0];", "  if (end === 'B' && !boltIn(S, id, 'A')) return no('a_first', 'Start bolt A first.');\n  const b = trayBolts(S)[0];"),
 ('bolt_from_nowhere', "const b = trayBolts(S)[0]; if (!b) return no('no_bolts', 'There are no bolts left in the tray.');\n  F.bolts[b].place = 'driver';", "let b = trayBolts(S)[0]; if (!b) { b = 'bolt-extra'; F.bolts[b] = { place: 'tray', turn: null }; }\n  F.bolts[b].place = 'driver';"),
 ('bolt_stays_in_tray', "F.bolts[b].place = 'driver'; F.driver = b;", "F.driver = b;"),
 ('start_without_bolt', "if (!F.driver || F.driverFor !== id + ':' + end) return no('no_bolt',", "if (!F.driver) return no('no_bolt',"),
 ('start_off_hole', "  if (w.offMm > 3) return no('off_hole', 'The bolt is not over its hole.');\n", ""),
 ('start_not_in_thread', "if (w.proudMm < C.START_MIN_MM || w.proudMm > C.START_MAX_MM) return no('not_started',", "if (w.proudMm < C.START_MIN_MM) return no('not_started',"),
 ('start_already_down', "if (w.proudMm < C.START_MIN_MM || w.proudMm > C.START_MAX_MM) return no('not_started', 'The bolt is not in its thread yet.');", "if (w.proudMm > C.START_MAX_MM) return no('not_started', 'The bolt is not in its thread yet.');"),
 ('start_keeps_driver_full', "F.bolts[b] = { place: 'plank:' + id + ':' + end, turn: 'started' }; F.driver = null; delete F.driverFor;", "F.bolts[b] = { place: 'plank:' + id + ':' + end, turn: 'started' };"),
 ('started_is_tight', "F.bolts[b] = { place: 'plank:' + id + ':' + end, turn: 'started' };", "F.bolts[b] = { place: 'plank:' + id + ':' + end, turn: 'tight' };"),
 ('withdraw_before_bolts', "if (!boltIn(S, id, 'A') || !boltIn(S, id, 'B')) return no('bolts_not_started', 'Start both bolts before the blade comes out, or the plank can creep.');", "if (!boltIn(S, id, 'A')) return no('bolts_not_started', 'Start both bolts before the blade comes out, or the plank can creep.');"),
 ('withdraw_still_low', "  if (w.clearMm < 5) return no('blade_low', 'The blade is still in the gap.');\n", ""),
 ('withdraw_leaves_blade', "F.blade = { state: 'withdrawn', at: null }; said(S, 'withdraw_blade', id); return yes();", "said(S, 'withdraw_blade', id); return yes();"),
 ('tighten_with_blade_in', "  if (F.blade.state === 'inserted') return no('blade_in', 'Withdraw the blade before tightening.');\n  if (end === 'B'", "  if (end === 'B'"),
 ('tighten_b_first', "  if (end === 'B' && boltIn(S, id, 'A').turn !== 'tight') return no('a_first', 'Tighten bolt A first.');\n", ""),
 ('tighten_not_flush', "if (w.proudMm > C.FLUSH_MM) return no('not_flush',", "if (w.proudMm > 30) return no('not_flush',"),
 ('tighten_twice', "if (b.turn === 'tight') return no('already_tight', 'Bolt ' + end + ' is already tight.');", ""),
 ('installed_after_one_bolt', "  if (end === 'B') {\n    const p = F.planks[id], r = atomic(S, 'install_refused',", "  if (end === 'A') {\n    const p = F.planks[id], r = atomic(S, 'install_refused',"),
 ('never_installed', "  if (end === 'B') {\n    const p = F.planks[id], r = atomic(S, 'install_refused',", "  if (false) {\n    const p = F.planks[id], r = atomic(S, 'install_refused',"),
 ('tighten_one_bolt_only_needed', "  if (!boltIn(S, id, 'A') || !boltIn(S, id, 'B')) return no('bolts_not_started', 'Start both bolts first.');\n", ""),
 # ---- stow ----
 ('stow_arm_out', "if (!w || w.armFolded !== true) return no('arm_out', 'The arm is not folded.');", ""),
 ('stow_over_unfixed', "  if (resting(S)) return no('plank_unfixed', 'Bolt down the plank on the bearers first.');\n  if (F.driver) return no('driver_full', 'The driver still holds a bolt.');", "  if (F.driver) return no('driver_full', 'The driver still holds a bolt.');"),
 ('stow_keeps_job', "if (r) return r; F.job = null; F.blade = { state: 'holder', at: null }; said(S, 'stow'); return yes();", "if (r) return r; F.blade = { state: 'holder', at: null }; said(S, 'stow'); return yes();"),
 ('stow_blade_not_back', "F.job = null; F.blade = { state: 'holder', at: null }; said(S, 'stow');", "F.job = null; said(S, 'stow');"),
 # ---- the log ----
 ('log_not_counted', "const said = (S, step, id, extra) => { S.fit.seq++; S.fit.log.push(", "const said = (S, step, id, extra) => { S.fit.log.push("),
 ('log_silent_step', "p.gapMm = w.gapMm; p.home = true; said(S, 'push_home', id, { gapMm: w.gapMm }); return yes();", "p.gapMm = w.gapMm; p.home = true; return yes();"),
 # ---- audit and restore ----
 ('restore_without_audit', "const S = { fit: o.fit, ledger: L }; audit(S); return S;", "const S = { fit: o.fit, ledger: L }; return S;"),
 ('restore_any_kind', "if (!o || o.v !== 1 || o.kind !== 'jetty_fit' || !o.fit || !o.custody) bad('not a saved fitting job');", "if (!o || o.v !== 1 || !o.fit || !o.custody) bad('not a saved fitting job');"),
 ('restore_any_version', "if (!o || o.v !== 1 || o.kind !== 'jetty_fit'", "if (!o || o.kind !== 'jetty_fit'"),
 ('audit_skips_ledger', "const F = S.fit; CU.audit(S.ledger);", "const F = S.fit;"),
 ('audit_planks_not_matched', "if (items.length !== ids.length || items.some(it => !F.planks[it.id])) bad('the planks here and in the ledger are not the same planks');", ""),
 ('audit_slot_unchecked', "if (p.slot !== w.slot || F.slots.indexOf(p.slot) < 0) bad(id + ' is at another place than the ledger says');", ""),
 ('audit_contacts_unchecked', "if (!p.contactA || !p.contactB || p.gapMm === null) bad(id + ' rests without both contacts and a gap');", ""),
 ('audit_one_contact_enough', "if (!p.contactA || !p.contactB || p.gapMm === null) bad(", "if ((!p.contactA && !p.contactB) || p.gapMm === null) bad("),
 ('audit_seated_bolts_unchecked', "if (w.state === 'seated' && !tight) bad(id + ' is marked seated without two tight bolts');", ""),
 ('audit_tight_not_seated', " if (w.state === 'resting' && tight) bad(id + ' has two tight bolts but is not recorded seated');", ""),
 ('audit_b_before_a', "if (bb && bb.turn === 'tight' && a.turn !== 'tight') bad(id + ' has B tight before A');", ""),
 ('audit_two_bolts_one_hole', "if (holes[q.place]) bad('two bolts in one hole');", ""),
 ('audit_bolt_nowhere', "if (!m || !F.planks[m[1]]) bad('bolt ' + k + ' is nowhere');", "if (!m) return true;"),
 ('audit_tray_turned', "if (q.place === 'tray') { if (q.turn !== null) bad('bolt ' + k + ' is in the tray but turned'); }", "if (q.place === 'tray') { }"),
 ('audit_hole_unturned', "if (q.turn !== 'started' && q.turn !== 'tight') bad('bolt ' + k + ' is in a hole but neither started nor tight');", ""),
 ('audit_driver_unchecked', "bad('the driver and the bolts disagree');", "void 0;"),
 ('audit_driver_bolt_unchecked', "if (q.turn !== null || F.driver !== k) bad('bolt ' + k + ' is in a driver that does not hold it');", ""),
 ('audit_bolt_in_stock_plank', "if (st !== 'resting' && st !== 'seated') bad('bolt ' + k + ' is in a plank that is not on the bearers');", ""),
 ('audit_blade_nowhere', "if (['holder', 'inserted', 'withdrawn'].indexOf(F.blade.state) < 0) bad('the blade is nowhere');", ""),
 ('audit_blade_points', "else if (F.blade.at !== null) bad('the blade is out but points at a plank');", ""),
 ('audit_blade_gap', "if (Math.abs(F.planks[id].gapMm - C.BLADE_MM) > C.GAP_TOL_MM) bad('the blade is in but the gap is not its thickness'); }", "}"),
 ('audit_blade_with_tight', "if (a && a.turn === 'tight' && F.blade.at === id) bad(id + ' has a tight bolt with the blade still in');", ""),
 ('audit_one_bolt_no_blade', "bad(id + ' has one bolt started and no blade in the gap');", "void 0;"),
 ('audit_bearers_order', "if (F.bearers && !F.setOut) bad('bearers without setting out');", ""),
 ('audit_rest_no_bearers', "if (!F.bearers && !p.given) bad(id + ' rests with no bearers');", ""),
 ('audit_log_gap', "F.log.forEach((e, i) => { if (!e || e.n !== i + 1) bad('the log has a gap at line ' + (i + 1)); });", ""),
 ('audit_log_count', "if (F.log.length !== F.seq) bad('the log has ' + F.log.length + ' lines but the counter says ' + F.seq);", ""),
 ('audit_job_unchecked', "if (F.job && (!j || j.status !== 'active' || j.robotId !== F.robot)) bad('the job is not an open job of this robot');", ""),
 ('audit_no_job', "if (!F.job && (held || rest)) bad('a plank is being fitted with no job');", ""),
 ('audit_fitting_marks', "if (p.slot !== null || p.contactA || p.contactB || p.gapMm !== null || p.home || a || bb) bad(id + ' is ' + w.state + ' but has fitting marks');", ""),
 ('audit_stock_carried', "if (w.state === 'stock' && p.carried) bad(id + ' is in stock but marked carried');", ""),
 ('audit_seated_gap', "if (w.state === 'seated' && !p.given && Math.abs(p.gapMm - C.BLADE_MM) > C.GAP_TOL_MM) bad(id + ' is seated with the wrong gap');", ""),
 ('audit_slots_unchecked', "if (!b || Object.keys(b.stages[0].sockets).join() !== F.slots.join()) bad('the deck places do not match the ledger');", ""),
 ('audit_robot_unchecked', "if (!S.ledger.robots().some(r => r.id === F.robot && r.tool === TOOL)) bad('the robot is not in the ledger');", ""),
 ('audit_record_shape', " || !(p.gapMm === null || num(p.gapMm))) bad(id + ' has a bad record');", ") bad(id + ' has a bad record');"),
 ('snapshot_without_audit', "function snapshot(S) { audit(S); return JSON.stringify(", "function snapshot(S) { return JSON.stringify("),
]
# Mutants the test is known not to catch, each with the reason. A survivor not named here fails the run.
SURVIVORS = {
 'traversable_when_resting': 'the same thing said twice: two tight bolts and "seated" always come together (tighten B installs; the audit refuses any state where they differ)',
 'start_without_bolt': 'cannot be reached: the driver only ever holds the bolt for the next hole in order, so a bolt for the wrong hole is refused earlier (a_first, bolt_in_hole)',
 'audit_skips_ledger': 'the custody ledger audits itself on every restore and cannot be damaged from outside; this line is a second look',
 'audit_bolt_in_stock_plank': 'covered twice: a plank in stock or in the claw with a bolt in it already fails the fitting-marks line',
 'audit_no_job': 'covered twice: a plank being fitted with no job also trips the next line (the ledger has an open job this file does not know)',
}

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='jettymut_')
    try:
        for sub in ('jetty', 'custody', 'grip'):
            shutil.copytree(os.path.join(ROOT, sub), os.path.join(d, sub), ignore=shutil.ignore_patterns('__pycache__', 'clips', '*.md', '*.png'))
        f = os.path.join(d, 'jetty', 'fit_model.js'); s = open(f).read()
        if s.count(old) != 1:
            return (name, 'STALE', 'old text occurs %d times' % s.count(old))
        open(f, 'w').write(s.replace(old, new))
        try:
            p = subprocess.run(['node', os.path.join('tests', 'test_fit.js')], cwd=os.path.join(d, 'jetty'), capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired:
            return (name, 'CAUGHT', 'FAIL: (timeout: the run never finished)')
        fails = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('FAIL:')]
        if p.returncode != 0 and fails:
            return (name, 'CAUGHT', fails[0][:110])
        return (name, 'SURVIVED', 'exit %d' % p.returncode)
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    todo = [m for m in M if not args or m[0] in args]
    if '--stale-selftest' in sys.argv:   # proves the runner refuses a pattern that is not in the model
        todo = [('selftest_stale', 'this text is not in the model', '')]
    names = [m[0] for m in M]
    if len(set(names)) != len(names):
        print('duplicate mutant names'); sys.exit(2)
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_fit.js')], capture_output=True, text=True, timeout=120)
    if base.returncode != 0:
        print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = stale = known = 0; bad = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        for name, res, why in ex.map(run_one, todo):
            if res == 'SURVIVED' and name in SURVIVORS: res = 'KNOWN'; why = SURVIVORS[name]; known += 1
            if res != 'CAUGHT' or '-v' in sys.argv: print('%-34s %-9s %s' % (name, res, why))
            if res == 'CAUGHT': caught += 1
            if res == 'STALE': stale += 1
            if res == 'SURVIVED': bad.append(name)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)) + (', %d KNOWN SURVIVORS' % known if known else '') + (', %d STALE' % stale if stale else '') + (', UNEXPLAINED SURVIVORS: ' + ' '.join(bad) if bad else ''))
    sys.exit(2 if stale else 1 if bad else 0)

if __name__ == '__main__':
    main()
