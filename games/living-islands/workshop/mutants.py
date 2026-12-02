#!/usr/bin/env python3
"""Mutant check for the workshop tool swap ledger (mounts.js, rack.js, swap.js).
Copies the folder to a temp dir, applies one deliberate break at a time to one file, and demands a plain
'FAIL:' line from that part's OWN locked test (mounts -> test_mounts.js, rack -> test_rack.js,
swap -> test_swap.js). A mutant that only the trace test catches counts as SURVIVED here.
Run: python3 mutants.py            (all)      python3 mutants.py rack   (one part)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {'mounts': 'mounts.js', 'rack': 'rack.js', 'swap': 'swap.js'}
OWN_TEST = {'mounts': 'test_mounts.js', 'rack': 'test_rack.js', 'swap': 'test_swap.js'}
ALL_TESTS = ['test_mounts.js', 'test_rack.js', 'test_swap.js', 'test_swap_trace.js']

# (part, name, old, new)   old/new may be lists of strings for a multi-place break; each old must occur exactly once
M = [
 # ------------------------------------------------------------------ part 1: mounts.js
 ('mounts', 'bay_b2_not_a_mount_class', "'H1', 'B1', 'B2'];\n  const TOOL_MOUNTS", "'H1', 'B1'];\n  const TOOL_MOUNTS"),
 ('mounts', 'bay_is_a_tool_mount', "const TOOL_MOUNTS = ['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1'];", "const TOOL_MOUNTS = ['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1', 'B1'];"),
 ('mounts', 'jaw_mass_2', "['jaw', 'W1', 1]", "['jaw', 'W1', 2]"),
 ('mounts', 'blade_on_f2', "['blade', 'F1', 2]", "['blade', 'F2', 2]"),
 ('mounts', 'heavy_blade_light', "['heavy_blade', 'F2', 3]", "['heavy_blade', 'F2', 2]"),
 ('mounts', 'gantry_light', "['gantry', 'D2', 3]", "['gantry', 'D2', 2]"),
 ('mounts', 'trailer_has_mass', "['trailer', 'H1', 0]", "['trailer', 'H1', 1]"),
 ('mounts', 'fork_on_d1', "['fork', 'D2', 2]", "['fork', 'D1', 2]"),
 ('mounts', 'saddle_on_d2', "['saddle', 'D1', 1]", "['saddle', 'D2', 1]"),
 ('mounts', 'winch_heavy', "['winch', 'D2', 2]", "['winch', 'D2', 3]"),
 ('mounts', 'magnet_dropped', "['magnet', 'W1', 1], ", ""),
 ('mounts', 'reducer_mass_2', "const REDUCER_MASS = 1;", "const REDUCER_MASS = 2;"),
 ('mounts', 'reducer_on_w1', "CLASS[REDUCER] = { mount: 'W2', mass: REDUCER_MASS };", "CLASS[REDUCER] = { mount: 'W1', mass: REDUCER_MASS };"),
 ('mounts', 'frame_s_budget_5', "grossBudget: 4,", "grossBudget: 5,"),
 ('mounts', 'frame_m_budget_8', "grossBudget: 9,", "grossBudget: 8,"),
 ('mounts', 'frame_s_wrist_4', "wristPayload: 3 }", "wristPayload: 4 }"),
 ('mounts', 'frame_m_wrist_8', "wristPayload: 7 }", "wristPayload: 8 }"),
 ('mounts', 'frame_s_gets_w2', "mounts: ['W1', 'F1', 'D1', 'H1']", "mounts: ['W1', 'W2', 'F1', 'D1', 'H1']"),
 ('mounts', 'frame_m_loses_hitch', "mounts: ['W2', 'F2', 'D2', 'H1']", "mounts: ['W2', 'F2', 'D2']"),
 ('mounts', 'unknown_frame_not_reported', "if (!has(FRAMES, frame)) return no('unknown frame class ' + frame);", ""),
 ('mounts', 'unknown_mount_not_reported', "if (MOUNT_CLASSES.indexOf(mount) < 0) return no('unknown mount class ' + mount);", ""),
 ('mounts', 'unknown_tool_not_reported', "if (!known(tool)) return no('unknown tool class ' + tool);", ""),
 ('mounts', 'drive_bay_accepted', "if (TOOL_MOUNTS.indexOf(mount) < 0) return no('mount ' + mount + ' is a drive bay, not a tool mount');", ""),
 ('mounts', 'frame_mount_not_checked', "if (f.mounts.indexOf(mount) < 0) return no(", "if (false) return no("),
 ('mounts', 'reducer_not_needed', "if (installed.indexOf(REDUCER) < 0) return no('W1 tool ' + tool + ' into W2 needs the reducer installed');", ""),
 ('mounts', 'w1_tools_fit_anywhere_with_reducer', "if (mount === 'W2' && c.mount === 'W1') {", "if (c.mount === 'W1') {"),
 ('mounts', 'w2_tools_into_w1', "if (mount === 'W2' && c.mount === 'W1') {", "if ((mount === 'W2' && c.mount === 'W1') || (mount === 'W1' && c.mount === 'W2')) {"),
 ('mounts', 'second_reducer_allowed', "if (tool === REDUCER && installed.indexOf(REDUCER) >= 0) return no('a reducer is already installed');", ""),
 ('mounts', 'mismatch_never_refused', "return no('mount class mismatch: ' + tool + ' fits ' + c.mount + ', not ' + mount);", "{}"),
 ('mounts', 'mismatch_reworded', "'mount class mismatch: '", "'mismatch: '"),
 ('mounts', 'weight_limit_is_strict', "if (total > f.grossBudget)", "if (total >= f.grossBudget)"),
 ('mounts', 'weight_ignores_installed', "for (const i of installed) total += CLASS[i].mass;", ""),
 ('mounts', 'weight_ignores_new_tool', "let total = c.mass;", "let total = 0;"),
 ('mounts', 'weight_never_refused', "if (total > f.grossBudget) return no(", "if (false) return no("),
 ('mounts', 'weight_reason_wrong_total', "' of ' + f.grossBudget + ' load units'", "' of ' + total + ' load units'"),
 ('mounts', 'installed_unknown_not_thrown', "for (const c of installed) if (!known(c)) fail(", "for (const c of []) if (!known(c)) fail("),
 ('mounts', 'installed_not_a_list_allowed', "if (!Array.isArray(installed)) fail('fits needs the installed parts as a list of class names');", ""),
 ('mounts', 'wrist_payload_not_capped', "Math.min(p, FRAMES.S.wristPayload)", "p"),
 ('mounts', 'wrist_payload_for_every_mount', "if (mount !== 'W1' && mount !== 'W2') return null;", ""),
 ('mounts', 'gross_budget_off_by_one', "return FRAMES[frame].grossBudget;", "return FRAMES[frame].grossBudget + 1;"),
 ('mounts', 'mass_of_unknown_not_thrown', "function massOf(c) { if (!known(c)) fail('unknown part class ' + String(c)); return CLASS[c].mass; }", "function massOf(c) { return CLASS[c].mass; }"),
 ('mounts', 'prototype_names_are_classes', "const known = (c) => typeof c === 'string' && has(CLASS, c);", "const known = (c) => typeof c === 'string' && (c in CLASS);"),
 # ------------------------------------------------------------------ part 2: rack.js
 ('rack', 'max_slots_13', "const MAX_SLOTS = 12;", "const MAX_SLOTS = 13;"),
 ('rack', 'condition_added', "const CONDITIONS = ['good', 'worn', 'broken'];", "const CONDITIONS = ['good', 'worn', 'broken', 'new'];"),
 ('rack', 'crate_place_extra_keys', "if (!sameKeys(p, ['kind', 'crate']) || !isName(p.crate))", "if (!isName(p.crate))"),
 ('rack', 'robot_place_role_unchecked', "|| (p.role !== 'tool' && p.role !== 'adapter')) fail('a robot place needs", "|| false) fail('a robot place needs"),
 ('rack', 'unknown_crate_unchecked', "if (p.kind === 'crate' && !crateIn(st, p.crate)) fail('unknown crate ' + p.crate);", ""),
 ('rack', 'unknown_slot_unchecked', "if (p.kind === 'rack' && st.slots.indexOf(p.slot) < 0) fail(", "if (false) fail("),
 ('rack', 'robot_places_not_occupied', "return (p.kind === 'rack' || p.kind === 'robot') ? (st.parts.find", "return (p.kind === 'rack') ? (st.parts.find"),
 ('rack', 'replaced_tool_counts_in_load', "!samePlace(x.place, except)).map", "true).map"),
 ('rack', 'reducer_in_tool_place', "if (to.role === 'tool' && part.class === M.REDUCER) fail('a reducer is an adapter: it goes in the adapter place');", ""),
 ('rack', 'fit_not_checked_on_seat', "if (!f.ok) fail(f.reason);\n  }\n\n  // one move", "}\n\n  // one move"),
 ('rack', 'place_to_same_place', "if (samePlace(from, to)) fail('part ' + partId + ' is already there');", ""),
 ('rack', 'undelivered_crate_usable', "for (const p of [from, to]) if (p.kind === 'crate' && !crateIn(st, p.crate).delivered) fail(", "for (const p of []) if (p.kind === 'crate' && !crateIn(st, p.crate).delivered) fail("),
 ('rack', 'claimed_part_movable', "if (pc) fail('part ' + partId + ' is claimed by job ' + pc.job);", ""),
 ('rack', 'robot_changes_without_a_job', "if (from.kind === 'robot' || to.kind === 'robot') fail('only a swap job may change what is on a robot');", ""),
 ('rack', 'claimed_slot_fillable', "if (to.kind === 'rack') { const sc = claimOfSlot(st, to.slot); if (sc) fail(", "if (to.kind === 'rack') { const sc = null; if (sc) fail("),
 ('rack', 'unknown_job_not_checked', "if (!c) fail('unknown job ' + by);", ""),
 ('rack', 'withdraw_to_any_slot', "if (partId === c.oldTool && samePlace(from, tool) && samePlace(to, slot)) kind = 'withdraw';", "if (partId === c.oldTool && samePlace(from, tool)) kind = 'withdraw';"),
 ('rack', 'no_unseat', "      else if (partId === c.newTool && samePlace(from, tool) && samePlace(to, c.newFrom)) kind = 'unseat';\n", ""),
 ('rack', 'no_refit', "      else if (partId === c.oldTool && samePlace(from, slot) && samePlace(to, tool)) kind = 'refit';\n", ""),
 ('rack', 'unseat_to_anywhere', "samePlace(from, tool) && samePlace(to, c.newFrom)) kind = 'unseat';", "samePlace(from, tool)) kind = 'unseat';"),
 ('rack', 'any_part_moved_by_a_job', "else fail('job ' + by + ' may not move part '", "else if (false) fail('job ' + by + ' may not move part '"),
 ('rack', 'broken_tool_seated', "if (kind === 'seat' && part.condition === 'broken') fail(", "if (false) fail("),
 ('rack', 'broken_old_tool_not_refitted', "if (kind === 'seat' && part.condition === 'broken')", "if (part.condition === 'broken')"),
 ('rack', 'full_slot_overwritten', "if (to.kind === 'rack' && occupant(st, to)) fail('rack slot ' + to.slot + ' is not empty');", ""),
 ('rack', 'place_log_forgets_the_job', "by: a.by === undefined ? null : a.by });", "by: null });"),
 ('rack', 'refused_calls_change_things', "const run = (fn) => { const d = clone(st); const r = fn(d); st = d; return r; };", "const run = (fn) => { const d = st; const r = fn(d); st = d; return r; };"),
 ('rack', 'place_all_without_a_job', "if (a.by === undefined) fail('placeAll: only a swap job may move several parts, name the job in by');", ""),
 ('rack', 'place_all_empty', "if (!Array.isArray(a.moves) || a.moves.length < 1)", "if (!Array.isArray(a.moves))"),
 ('rack', 'place_all_logs_one_move', "logAdd(d, 'placeAll', a.cause, { moves: done, by: a.by });", "logAdd(d, 'placeAll', a.cause, { moves: done.slice(0, 1), by: a.by });"),
 ('rack', 'remove_from_robot', "if (p.place.kind === 'robot') fail('remove: only a swap job may take a tool off a robot');", ""),
 ('rack', 'remove_claimed', "if (c) fail('remove: part ' + p.id + ' is claimed by job ' + c.job);", ""),
 ('rack', 'remove_from_undelivered_crate', "if (p.place.kind === 'crate' && !crateIn(d, p.place.crate).delivered) fail('remove: crate '", "if (false) fail('remove: crate '"),
 ('rack', 'remove_deletes_the_part', "p.place = { kind: 'transit' };", "d.parts.splice(d.parts.indexOf(p), 1);"),
 ('rack', 'reserve_takes_possession', "d.claims.push({ job: a.job,", "n.place = { kind: 'transit' }; d.claims.push({ job: a.job,"),
 ('rack', 'reserve_old_tool_anywhere', "if (!samePlace(o.place, toolPos)) fail('reserve: the old tool '", "if (false) fail('reserve: the old tool '"),
 ('rack', 'reserve_same_tool_twice', "if (n === o) fail('reserve: the new tool must be a different part from the old tool');", ""),
 ('rack', 'reserve_robot_twice', "if (rc) fail('reserve: robot ' + r.id + ' is already reserved by job ' + rc.job);", ""),
 ('rack', 'reserve_claimed_tool', "for (const t of [o, n]) { const pc = claimOfPart(d, t.id); if (pc) fail(", "for (const t of []) { const pc = claimOfPart(d, t.id); if (pc) fail("),
 ('rack', 'reserve_slot_twice', "if (sc) fail('reserve: rack slot ' + a.slot + ' is already reserved by job ' + sc.job);", ""),
 ('rack', 'reserve_new_tool_on_a_robot', "if (p.kind === 'robot') fail('reserve: the new tool ' + n.id + ' is on a robot, it must be in the rack or a delivered crate');", ""),
 ('rack', 'reserve_new_tool_in_transit', "if (p.kind === 'transit') fail('reserve: the new tool ' + n.id + ' is in transit,", "if (false) fail('reserve: the new tool ' + n.id + ' is in transit,"),
 ('rack', 'reserve_from_undelivered_crate', "if (p.kind === 'crate' && !crateIn(d, p.crate).delivered) fail('reserve: crate '", "if (false) fail('reserve: crate '"),
 ('rack', 'reserve_broken_new_tool', "if (n.condition === 'broken') fail('reserve: the new tool ' + n.id + ' is broken');", ""),
 ('rack', 'reserve_into_a_full_slot', "if (occupant(d, { kind: 'rack', slot: a.slot })) fail('reserve: rack slot ' + a.slot + ' is not empty');", ""),
 ('rack', 'reserve_incompatible_tool', "if (!f.ok) fail('reserve: ' + f.reason);", ""),
 ('rack', 'reserve_remembers_wrong_origin', "newFrom: clone(p) });", "newFrom: { kind: 'transit' } });"),
 ('rack', 'release_unknown_job', "if (i < 0) fail('release: unknown job ' + String(a.job));", ""),
 ('rack', 'release_keeps_the_claim', "d.claims.splice(i, 1);", ""),
 ('rack', 'add_part_twice', "if (partIn(d, a.id)) fail('addPart: part ' + a.id + ' already exists');", ""),
 ('rack', 'add_part_into_full_slot', "if (occupant(d, at)) fail('addPart: rack slot ' + at.slot + ' is not empty');", ""),
 ('rack', 'add_part_into_reserved_slot', "const sc = claimOfSlot(d, at.slot); if (sc) fail('addPart: rack slot '", "const sc = null; if (sc) fail('addPart: rack slot '"),
 ('rack', 'add_part_onto_reserved_robot', "const rc = claimOfRobot(d, at.robot); if (rc) fail('addPart: robot '", "const rc = null; if (rc) fail('addPart: robot '"),
 ('rack', 'add_part_wrong_mass', "mass: M.massOf(a.class),", "mass: 1,"),
 ('rack', 'add_part_any_condition', "if (CONDITIONS.indexOf(a.condition) < 0) fail('addPart: the condition must be one of '", "if (false) fail('addPart: the condition must be one of '"),
 ('rack', 'condition_set_to_same', "if (p.condition === a.condition) fail('setCondition: part '", "if (false) fail('setCondition: part '"),
 ('rack', 'wear_of_zero', "if (!isInt(a.points) || a.points < 1)", "if (!isInt(a.points) || a.points < 0)"),
 ('rack', 'wear_fractional', "if (!isInt(a.points) || a.points < 1)", "if (typeof a.points !== 'number' || a.points < 1)"),
 ('rack', 'seat_resets_wear', "    part.place = to;\n    return { from, to };", "    part.place = to;\n    if (to.kind === 'robot') robotIn(st, to.robot).wear = 0;\n    return { from, to };"),
 ('rack', 'robot_serial_shared', "if (d.robots.some((r) => r.serial === a.serial)) fail('addRobot: serial '", "if (false) fail('addRobot: serial '"),
 ('rack', 'deliver_without_witness', "needWitness(a.witness, ['crateAtWorkshop'], 'deliverCrate');", ""),
 ('rack', 'deliver_twice', "if (c.delivered) fail('deliverCrate: crate ' + c.id + ' is already delivered');", ""),
 ('rack', 'witness_truthy', "for (const k of keys) if (w[k] !== true) fail(", "for (const k of keys) if (!w[k]) fail("),
 ('rack', 'witness_not_an_object', "if (!isObj(w)) fail(label + ': the witness must be an object');", ""),
 ('rack', 'cause_not_required', "function needCause(a, label) { if (typeof a.cause !== 'string' || !a.cause.trim()) fail(label + ': a named cause is required'); }", "function needCause(a, label) {}"),
 ('rack', 'robot_mass_forgets_reducer', "reduce((t, p) => t + p.mass, 0);", "reduce((t, p) => t + (p.class === 'reducer' ? 0 : p.mass), 0);"),
 ('rack', 'free_slots_miscounted', "out.freeSlots = st.slots.filter((s) => !occupant(st, { kind: 'rack', slot: s })).length;", "out.freeSlots = st.slots.length;"),
 ('rack', 'class_counts_unsorted', "for (const k of Object.keys(out.classes).sort()) sorted[k]", "for (const k of Object.keys(out.classes)) sorted[k]"),
 ('rack', 'snapshot_shares_data', "snapshot() { return clone({", "snapshot() { return ({"),
 ('rack', 'where_shares_data', "return p ? clone(p.place) : null; },", "return p ? p.place : null; },"),
 ('rack', 'log_numbers_skip', "n: st.log.length + 1, type, cause }", "n: st.log.length + 2, type, cause }"),
 ('rack', 'restore_any_version', "if (snap.version !== VERSION) fail('unknown snapshot version');", ""),
 ('rack', 'restore_wrong_mass', "if (p.mass !== M.massOf(p.class)) fail(", "if (false) fail("),
 ('rack', 'restore_two_parts_in_a_place', "if (seen.has(k)) fail('two parts are in the '", "if (false) fail('two parts are in the '"),
 ('rack', 'restore_shared_serial', "if (serials.has(r.serial)) fail(", "if (false) fail("),
 ('rack', 'restore_unfitting_part', "if (!f.ok) fail('part ' + p.id + ' does not fit its robot place: ' + f.reason);", ""),
 ('rack', 'restore_old_tool_lost', "if (!samePlace(o.place, toolPos) && !samePlace(o.place, slotPos)) fail(", "if (false) fail("),
 ('rack', 'restore_new_tool_lost', "if (!samePlace(n.place, nf) && !samePlace(n.place, toolPos)) fail(", "if (false) fail("),
 ('rack', 'restore_reserved_slot_taken', "if (so && so !== o) fail(", "if (false) fail("),
 ('rack', 'restore_log_gap', "if (!isObj(e) || e.n !== i + 1) fail('the log must be numbered 1, 2, 3 with no gaps');", "if (!isObj(e)) fail('the log must be numbered 1, 2, 3 with no gaps');"),
 ('rack', 'restore_two_claims_same_job', "if (jobs.has(c.job)) fail(", "if (false) fail("),
 ('rack', 'restore_two_claims_same_robot', "if (cRobots.has(c.robot)) fail(", "if (false) fail("),
 ('rack', 'restore_two_claims_same_slot', "if (cSlots.has(s)) fail(", "if (false) fail("),
 ('rack', 'restore_two_claims_same_tool', "if (cTools.has(t)) fail(", "if (false) fail("),
 ('rack', 'restore_origin_in_undelivered_crate', "if (nf.kind === 'crate' && !crateIn(st, nf.crate).delivered) fail('job '", "if (false) fail('job '"),
 ('rack', 'audit_always_true', "readState(ledger.snapshot());\n    return true;", "return true;"),
 # ------------------------------------------------------------------ part 3: swap.js
 ('swap', 'phases_reordered', "'supported', 'unlocked', 'withdrawn'", "'unlocked', 'supported', 'withdrawn'"),
 ('swap', 'park_drops_unloaded', "park: ['robotStationary', 'onWorkshopGround', 'unloaded', 'powerOff'],", "park: ['robotStationary', 'onWorkshopGround', 'powerOff'],"),
 ('swap', 'park_drops_power_off', "park: ['robotStationary', 'onWorkshopGround', 'unloaded', 'powerOff'],", "park: ['robotStationary', 'onWorkshopGround', 'unloaded'],"),
 ('swap', 'park_drops_stationary', "park: ['robotStationary', 'onWorkshopGround', 'unloaded', 'powerOff'],", "park: ['onWorkshopGround', 'unloaded', 'powerOff'],"),
 ('swap', 'support_without_the_rack', "support: ['robotParked', 'powerOff', 'rackSupportsOldTool'],", "support: ['robotParked', 'powerOff'],"),
 ('swap', 'unlock_without_parked', "unlock: ['robotParked', 'powerOff', 'latchUnlocked'],", "unlock: ['powerOff', 'latchUnlocked'],"),
 ('swap', 'seat_while_powered', "seat: ['robotParked', 'powerOff', 'newToolSeated'],", "seat: ['robotParked', 'newToolSeated'],"),
 ('swap', 'lock_without_confirmation', "lock: ['robotParked', 'powerOff', 'latchConfirmed'],", "lock: ['robotParked', 'powerOff'],"),
 ('swap', 'test_while_loaded', "test: ['unloaded', 'powerOnTestPassed'],", "test: ['powerOnTestPassed'],"),
 ('swap', 'release_without_clear', "release: ['workshopClear']", "release: []"),
 ('swap', 'reserve_without_replacement_seen', "reserve: ['replacementAtWorkshop'],", "reserve: [],"),
 ('swap', 'abort_unlocked_without_latch', "unlocked: ['jobStopped', 'latchConfirmed'],", "unlocked: ['jobStopped'],"),
 ('swap', 'abort_withdrawn_without_refit', "withdrawn: ['jobStopped', 'oldToolRefitted', 'latchConfirmed'],", "withdrawn: ['jobStopped', 'latchConfirmed'],"),
 ('swap', 'abort_seated_without_removal', "seated: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed'],\n    locked", "seated: ['jobStopped', 'oldToolRefitted', 'latchConfirmed'],\n    locked"),
 ('swap', 'abort_tested_without_latch', "tested: ['jobStopped', 'newToolRemoved', 'oldToolRefitted', 'latchConfirmed']\n", "tested: ['jobStopped', 'newToolRemoved', 'oldToolRefitted']\n"),
 ('swap', 'witness_truthy', "for (const k of keys) if (w[k] !== true) fail(", "for (const k of keys) if (!w[k]) fail("),
 ('swap', 'witness_not_an_object', "if (!isObj(w)) fail(label + ': the witness must be an object');", ""),
 ('swap', 'cause_not_required', "function needCause(a, label) { if (typeof a.cause !== 'string' || !a.cause.trim()) fail(label + ': a named cause is required'); }", "function needCause(a, label) {}"),
 ('swap', 'lost_reservation_not_noticed', "if (!c) return 'job ' + j.job + ' has lost its reservation in the rack';", ""),
 ('swap', 'claim_fields_not_compared', "for (const k of ['robot', 'mount', 'slot', 'oldTool', 'newTool']) if (c[k] !== j[k]) return", "for (const k of []) if (c[k] !== j[k]) return"),
 ('swap', 'claim_origin_not_compared', "if (J(c.newFrom) !== J(j.newFrom)) return", "if (false) return"),
 ('swap', 'early_phase_positions_unchecked', "if (at <= 3) { if (oldAt !== J(toolPos(j)) || newAt !== J(j.newFrom)) return", "if (at <= 3) { if (false) return"),
 ('swap', 'unlocked_treated_as_withdrawn', "if (at <= 3) {", "if (at <= 2) {"),
 ('swap', 'withdrawn_positions_unchecked', "else if (at === 4) { if (oldAt !== J(slotPos(j)) || newAt !== J(j.newFrom)) return", "else if (at === 4) { if (false) return"),
 ('swap', 'seated_positions_unchecked', "else if (oldAt !== J(slotPos(j)) || newAt !== J(toolPos(j))) return", "else if (false) return"),
 ('swap', 'robot_serial_not_compared', "if (r.serial !== j.serial) fail(", "if (false) fail("),
 ('swap', 'unknown_robot_in_job', "if (!r) fail('job ' + j.job + ' names an unknown robot');", ""),
 ('swap', 'restore_duplicate_job', "if (names.has(j.job)) fail(", "if (false) fail("),
 ('swap', 'restore_phases_unchecked', "if (!want || J(j.phases) !== J(want)) fail(", "if (false) fail("),
 ('swap', 'restore_abort_after_everything', "prior.length >= 1 && prior.length <= 8", "prior.length >= 0 && prior.length <= 9"),
 ('swap', 'restore_claim_without_job', "for (const c of rack.claims()) if (!active.has(c.job)) fail(", "for (const c of []) if (!active.has(c.job)) fail("),
 ('swap', 'restore_positions_unchecked', "if (isActive(j)) { const p = positionsProblem(rack, j); if (p) fail(p); }", ""),
 ('swap', 'restore_log_gap', "if (!isObj(e) || e.n !== i + 1) fail('the log must be numbered 1, 2, 3 with no gaps');", "if (!isObj(e)) fail('the log must be numbered 1, 2, 3 with no gaps');"),
 ('swap', 'restore_log_type', "if (LOG_TYPES.indexOf(e.type) < 0) fail(", "if (false) fail("),
 ('swap', 'restore_log_cause', "if (typeof e.cause !== 'string' || !e.cause.trim()) fail('log entry '", "if (false) fail('log entry '"),
 ('swap', 'restore_any_version', "if (snap.version !== VERSION) fail('unknown snapshot version');", ""),
 ('swap', 'repeat_not_refused', "if (cur >= tgt) fail(name + ': job ' + j.job + ' is already ' + j.state);", ""),
 ('swap', 'skip_not_refused', "if (cur < tgt - 1) fail(name + ': job ' + j.job + ' must be ' + PHASES[tgt - 1] + ' first');", ""),
 ('swap', 'aborted_job_steps_on', "if (j.state === 'aborted') fail(name + ': job '", "if (false) fail(name + ': job '"),
 ('swap', 'skip_names_the_wrong_phase', "' must be ' + PHASES[tgt - 1] + ' first'", "' must be ' + PHASES[tgt] + ' first'"),
 ('swap', 'unknown_job_not_refused', "if (!j) fail(name + ': unknown job ' + String(a.job));", ""),
 ('swap', 'step_without_witness', "needWitness(a.witness, WITNESS[name], name);", ""),
 ('swap', 'step_ignores_the_rack', "      const p = positionsProblem(rack, j);\n      if (p) fail(name + ': ' + p);\n      if (act) act(j);", "      if (act) act(j);"),
 ('swap', 'withdraw_moves_nothing', "withdraw(a) { return step('withdraw', 'withdrawn', a, (j) => rack.place({ part: j.oldTool, to: slotPos(j), by: j.job, cause: a.cause })); },", "withdraw(a) { return step('withdraw', 'withdrawn', a); },"),
 ('swap', 'withdraw_to_the_wrong_place', "rack.place({ part: j.oldTool, to: slotPos(j), by: j.job", "rack.place({ part: j.oldTool, to: { kind: 'transit' }, by: j.job"),
 ('swap', 'seat_moves_nothing', "seat(a) { return step('seat', 'seated', a, (j) => rack.place({ part: j.newTool, to: toolPos(j), by: j.job, cause: a.cause })); },", "seat(a) { return step('seat', 'seated', a); },"),
 ('swap', 'seat_the_old_tool', "rack.place({ part: j.newTool, to: toolPos(j), by: j.job", "rack.place({ part: j.oldTool, to: toolPos(j), by: j.job"),
 ('swap', 'seat_wears_the_robot', "(j) => rack.place({ part: j.newTool, to: toolPos(j), by: j.job, cause: a.cause })); },", "(j) => { rack.place({ part: j.newTool, to: toolPos(j), by: j.job, cause: a.cause }); rack.wearRobot({ robot: j.robot, points: 1, cause: a.cause }); }); },"),
 ('swap', 'release_keeps_the_claim', "release(a) { return step('release', 'released', a, (j) => rack.release({ job: j.job, cause: a.cause })); },", "release(a) { return step('release', 'released', a); },"),
 ('swap', 'phase_not_recorded', "j.state = target; j.phases.push(target);", "j.state = target;"),
 ('swap', 'step_log_forgets_the_job', "entry(name, a.cause, { job: j.job, state: target });", "entry(name, a.cause, { state: target });"),
 ('swap', 'step_log_forgets_the_state', "entry(name, a.cause, { job: j.job, state: target });", "entry(name, a.cause, { job: j.job });"),
 ('swap', 'abort_without_witness', "needWitness(a.witness, ABORT_WITNESS[j.state], 'abort');", ""),
 ('swap', 'abort_forgets_to_refit', "if (at === 4) rack.place({ part: j.oldTool, to: toolPos(j), by: j.job, cause: a.cause });", "if (at === 4) { }"),
 ('swap', 'abort_forgets_to_unseat', "else if (at >= 5) rack.placeAll(", "else if (at >= 99) rack.placeAll("),
 ('swap', 'abort_puts_the_old_tool_first', "moves: [{ part: j.newTool, to: j.newFrom }, { part: j.oldTool, to: toolPos(j) }]", "moves: [{ part: j.oldTool, to: toolPos(j) }, { part: j.newTool, to: j.newFrom }]"),
 ('swap', 'abort_keeps_the_claim', "rack.release({ job: j.job, cause: a.cause });\n        const from = j.state;", "const from = j.state;"),
 ('swap', 'released_job_abortable', "if (j.state === 'released') fail('abort: job ' + j.job + ' is already released');", ""),
 ('swap', 'abort_twice', "if (j.state === 'aborted') fail('abort: job ' + j.job + ' was aborted and stays aborted');", ""),
 ('swap', 'abort_log_forgets_the_phase', "entry('abort', a.cause, { job: j.job, from });", "entry('abort', a.cause, { job: j.job });"),
 ('swap', 'abort_unknown_job', "if (!j) fail('abort: unknown job ' + String(a.job));", ""),
 ('swap', 'job_name_reused', "if (find(a.job)) fail('reserve: job ' + a.job + ' already exists');", ""),
 ('swap', 'reserve_without_witness', "needWitness(a.witness, WITNESS.reserve, 'reserve');", ""),
 ('swap', 'reserve_records_the_wrong_serial', "serial: rack.robot(c.robot).serial,", "serial: c.robot,"),
 ('swap', 'reserve_records_no_phase', "state: 'reserved', phases: ['reserved'] };", "state: 'reserved', phases: [] };"),
 ('swap', 'active_lists_finished_jobs', "active() { return jobs.filter(isActive).map((j) => j.job); },", "active() { return jobs.map((j) => j.job); },"),
 ('swap', 'aborted_job_is_active', "const isActive = (j) => j.state !== 'released' && j.state !== 'aborted';", "const isActive = (j) => j.state !== 'released';"),
 ('swap', 'snapshot_shares_jobs', "jobs: clone(jobs), log: clone(log) }; }", "jobs: jobs, log: clone(log) }; }"),
 ('swap', 'job_view_shares_data', "const view = (j) => clone(j);", "const view = (j) => j;"),
 ('swap', 'log_view_shares_data', "log() { return clone(log); },", "log() { return log; },"),
 ('swap', 'busy_rack_accepted', "if (a.rack.claims().length) fail('createSwaps: the rack already holds reservations');", ""),
 ('swap', 'create_log_wrong', "log.push({ n: 1, type: 'create', cause: a.cause });", "log.push({ n: 1, type: 'init', cause: a.cause });"),
 ('swap', 'audit_always_true', "restoreSwaps(ledger.snapshot());\n    return true;", "return true;"),
 ('swap', 'tool_on_names_the_mount', "return m ? m.tool : null;", "return m ? m.mount : null;"),
]


def run(cwd, tests):
    for t in tests:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True, timeout=300)
        out = p.stdout + p.stderr
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''


def apply(src, old, new):
    olds = old if isinstance(old, list) else [old]
    news = new if isinstance(new, list) else [new]
    for o, n in zip(olds, news):
        if src.count(o) != 1:
            return None, o
        src = src.replace(o, n, 1)
    return src, None


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    # the good version must pass every test first
    t, code, fl, _ = run(HERE, ALL_TESTS)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    srcs = {k: open(os.path.join(HERE, v)).read() for k, v in FILES.items()}
    per = {k: [0, 0] for k in FILES}
    bad = []

    def one(item):
        part, name, old, new = item
        src, missing = apply(srcs[part], old, new)
        if src is None:
            return part, name, 'bad', 'BAD MUTATION TEXT (not exactly once): ' + str(missing)[:60]
        if src == srcs[part]:
            return part, name, 'bad', 'MUTATION CHANGES NOTHING'
        d = tempfile.mkdtemp(prefix='mut_')
        try:
            shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
            for f in FILES.values():
                shutil.copy(os.path.join(HERE, f), d)
            shutil.copy(os.path.join(HERE, 'package.json'), d)
            open(os.path.join(d, FILES[part]), 'w').write(src)
            try:
                t, code, fl, last = run(d, [OWN_TEST[part]])
            except subprocess.TimeoutExpired:
                return part, name, 'bad', 'SURVIVED (tests hung)'
            if code != 0 and fl:
                return part, name, 'ok', 'CAUGHT  ' + fl[:90]
            return part, name, 'bad', 'SURVIVED (exit=%s, no plain FAIL line) %s' % (code, last[:60])
        finally:
            shutil.rmtree(d, ignore_errors=True)

    items = [m for m in M if not only or m[0] == only]
    for part, name, status, msg in ThreadPoolExecutor(max_workers=max(1, os.cpu_count() or 1)).map(one, items):
        per[part][1] += 1
        if status == 'ok': per[part][0] += 1
        else: bad.append(name)
        print('%-8s %-40s %s' % (part, name, msg))
    tot = sum(v[0] for v in per.values()); n = sum(v[1] for v in per.values())
    for k, v in per.items():
        if v[1]: print('  %-8s caught %d of %d' % (k, v[0], v[1]))
    print('MUTANTS CAUGHT %d of %d' % (tot, n))
    if bad: print('NOT CAUGHT: ' + ', '.join(bad))
    sys.exit(0 if tot == n and not bad else 1)

main()
