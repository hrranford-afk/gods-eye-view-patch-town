#!/usr/bin/env python3
"""Mutant check for team.js. Copies team.js and tests to a temp dir, applies one deliberate
break at a time, and demands a plain 'FAIL:' line from the locked tests. Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['test_team.js', 'test_team_trace.js']

M = [
 # --- numbers and floors ---
 ('near_limit_loose', "const NEAR = 1.0;", "const NEAR = 5.0;"),
 ('anchor_tolerance_loose', "const ANCHOR_TOL = 0.05;", "const ANCHOR_TOL = 0.5;"),
 ('pose_tolerance_loose', "const POSE_TOL = 0.05;", "const POSE_TOL = 0.5;"),
 ('lift_battery_floor_low', "const BATTERY_LIFT = 0.2;", "const BATTERY_LIFT = 0.1;"),
 ('move_battery_floor_low', "const BATTERY_MOVE = 0.1;", "const BATTERY_MOVE = 0.05;"),
 ('solo_length_loose', "const SOLO_LENGTH = 2.0;", "const SOLO_LENGTH = 10.0;"),
 ('swept_margin_zero', "const SWEPT_MARGIN = 0.25;", "const SWEPT_MARGIN = 0;"),
 ('lower_distance_loose', "const MAX_LOWER_DISTANCE = 2.0;", "const MAX_LOWER_DISTANCE = 20;"),
 ('player_capacity_loose', "const PLAYER_MAX_CAPACITY = 1.5;", "const PLAYER_MAX_CAPACITY = 15;"),
 ('player_speed_loose', "const PLAYER_MAX_SPEED = 0.5;", "const PLAYER_MAX_SPEED = 5;"),
 # --- witness machinery ---
 ('witness_false_passes', "if (w[k] !== true) fail(label", "if (w[k] === undefined) fail(label"),
 ('witness_truthy_passes', "if (w[k] !== true) fail(label", "if (!w[k]) fail(label"),
 ('witness_missing_passes', "if (!has(w, k)) fail(label + ': ' + who + 'witness ' + k + ' is missing');", ""),
 ('number_unknown_passes', "if (!has(w, key) || !isNum(w[key])) fail(", "if (!has(w, key)) fail("),
 ('number_min_exclusive', "if (mode === 'min' && w[key] < limit)", "if (mode === 'min' && w[key] <= limit)"),
 ('number_max_exclusive', "if (mode === 'max' && w[key] > limit)", "if (mode === 'max' && w[key] >= limit)"),
 ('number_min_ignored', "if (mode === 'min' && w[key] < limit)", "if (false)"),
 ('number_max_ignored', "if (mode === 'max' && w[key] > limit)", "if (false)"),
 ('cause_not_required', "function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }", "function needCause(c, label) {}"),
 ('phantom_support_accepted', "if (!has(j.assign, k)) fail(label + ': witness names support '", "if (false) fail(label + ': witness names support '"),
 ('missing_support_accepted', "if (!isObj(e)) fail(label + ': ' + who + 'no witness yet; the team waits for it');", "if (!isObj(e)) continue;"),
 ('supports_object_not_needed', "if (!isObj(w.supports)) fail(label + ': witness supports is missing');", "if (!isObj(w.supports)) w = { supports: {} };"),
 ('per_support_numbers_skipped', "for (const [k, mode, lim] of req.nums) needNum(e, k, mode, lim, label, who);", ""),
 ('per_support_bools_skipped', "needTrue(e, req.bools, label, who);", ""),
 ('shared_keys_skipped_advance', "needTrue(w, SHARED[a.phase], label, 'team: ');", ""),
 ('shared_keys_skipped_step', "needTrue(a.witness, SHARED.carry, label, 'team: ');", ""),
 ('shared_route_clear_dropped', "carry: ['sweptClear', 'terrainOk', 'routeClear'],", "carry: ['sweptClear', 'terrainOk'],"),
 ('shared_swept_clear_dropped', "carry: ['sweptClear', 'terrainOk', 'routeClear'],", "carry: ['terrainOk', 'routeClear'],"),
 ('shared_terrain_dropped', "carry: ['sweptClear', 'terrainOk', 'routeClear'],", "carry: ['sweptClear', 'routeClear'],"),
 ('shared_dest_support_dropped', "lower: ['destSupport', 'stableTarget', 'levelOk'],", "lower: ['stableTarget', 'levelOk'],"),
 ('shared_valid_support_dropped', "'collisionFree', 'validSupport'],", "'collisionFree'],"),
 ('shared_level_dropped', "lift: ['poseContinuous', 'stable', 'levelOk'],", "lift: ['poseContinuous', 'stable'],"),
 ('shared_loaded_in_place_dropped', "engage: ['supportedLoadInPlace'],", "engage: [],"),
 ('shared_approach_route_dropped', "approach: ['routeClear'],", "approach: [],"),
 ('shared_fault_cleared_dropped', "return: [], resume: ['faultCleared']", "return: [], resume: []"),
 ('support_approach_distance_dropped', "nums: [['distance', 'max', NEAR], [pk, 'min', BATTERY_MOVE]]", "nums: [[pk, 'min', BATTERY_MOVE]]"),
 ('support_approach_battery_dropped', "nums: [['distance', 'max', NEAR], [pk, 'min', BATTERY_MOVE]]", "nums: [['distance', 'max', NEAR]]"),
 ('support_align_distance_dropped', "nums: [['anchorDistance', 'max', ANCHOR_TOL]]", "nums: []"),
 ('support_engage_lock_dropped', "['gripContact', 'toolLocked']", "['gripContact']"),
 ('support_engage_contact_dropped', "['gripContact', 'toolLocked']", "['toolLocked']"),
 ('support_engage_not_needed', "bools: ['supportEngaged'].concat(player ? ['holdActionVisible'] : ['gripContact', 'toolLocked'])", "bools: [].concat(player ? ['holdActionVisible'] : ['gripContact', 'toolLocked'])"),
 ('player_hold_not_needed_engage', "['supportEngaged'].concat(player ? ['holdActionVisible'] :", "['supportEngaged'].concat(player ? [] :"),
 ('support_lift_capacity_dropped', "bools: ['supportEngaged', 'capacityOk'].concat(hold)", "bools: ['supportEngaged'].concat(hold)"),
 ('support_lift_battery_dropped', "nums: [[pk, 'min', BATTERY_LIFT], ['targetError', 'max', POSE_TOL]] };\n      case 'carry'", "nums: [['targetError', 'max', POSE_TOL]] };\n      case 'carry'"),
 ('support_lift_target_dropped', "nums: [[pk, 'min', BATTERY_LIFT], ['targetError', 'max', POSE_TOL]] };\n      case 'carry'", "nums: [[pk, 'min', BATTERY_LIFT]] };\n      case 'carry'"),
 ('support_carry_attached_dropped', "bools: ['supportEngaged', 'cargoAttached'].concat(hold, drive)", "bools: ['supportEngaged'].concat(hold, drive)"),
 ('support_carry_traction_dropped', "bools: ['supportEngaged', 'cargoAttached'].concat(hold, drive)", "bools: ['supportEngaged', 'cargoAttached'].concat(hold)"),
 ('support_carry_target_dropped', "nums: [[pk, 'min', BATTERY_MOVE], ['targetError', 'max', POSE_TOL]] };\n      case 'align_dest'", "nums: [[pk, 'min', BATTERY_MOVE]] };\n      case 'align_dest'"),
 ('support_carry_battery_dropped', "nums: [[pk, 'min', BATTERY_MOVE], ['targetError', 'max', POSE_TOL]] };\n      case 'align_dest'", "nums: [['targetError', 'max', POSE_TOL]] };\n      case 'align_dest'"),
 ('player_stamina_uses_battery', "const player = c.kind === 'player', pk = player ? 'stamina' : 'battery';", "const player = c.kind === 'player', pk = 'battery';"),
 ('support_return_noload_dropped', "['armFolded', 'noCargo']", "['armFolded']"),
 ('support_resume_traction_dropped', "case 'resume': return { bools: drive,", "case 'resume': return { bools: [],"),
 ('support_resume_battery_dropped', "case 'resume': return { bools: drive, nums: [[pk, 'min', BATTERY_LIFT]] };", "case 'resume': return { bools: drive, nums: [] };"),
 ('resume_engaged_unchecked', "if (j.engaged) for (const k of Object.keys(j.assign)) needTrue(", "if (false) for (const k of Object.keys(j.assign)) needTrue("),
 # --- swept route, speed, pose ---
 ('speed_cap_ignored', "if (w.commandedSpeed > cap + EPS) fail(", "if (false) fail("),
 ('speed_uses_fastest', "return v.length ? Math.min.apply(null, v) : null; };", "return v.length ? Math.max.apply(null, v) : null; };"),
 ('speed_zero_allowed', "needNum(w, 'commandedSpeed', 'min', EPS, label, 'team: ');", "needNum(w, 'commandedSpeed', 'min', -1, label, 'team: ');"),
 ('corridor_ignored', "needNum(w, 'corridorWidth', 'min', sw, label, 'route: ');", ""),
 ('turn_clearance_ignored', "if (j.route.turns > 0) needNum(", "if (false) needNum("),
 ('turn_clearance_always', "if (j.route.turns > 0) needNum(", "if (true) needNum("),
 ('swept_turn_is_straight', "return (hasTurns ? Math.sqrt(load.length * load.length + w * w) : w) + 2 * SWEPT_MARGIN;", "return w + 2 * SWEPT_MARGIN;"),
 ('swept_ignores_carrier_width', "const w = Math.max(load.width, Math.max.apply(null, (carrierWidths || []).concat([0])));", "const w = load.width;"),
 ('target_ignores_pose', "s: j.pose.s + a.offset, heading: j.pose.heading };", "s: a.offset, heading: j.pose.heading };"),
 ('target_ignores_anchor', "s: j.pose.s + a.offset, heading: j.pose.heading };", "s: j.pose.s, heading: j.pose.heading };"),
 ('step_past_end_allowed', "if (j.pose.s + a.distance > j.route.length + EPS) fail(", "if (false) fail("),
 ('step_zero_allowed', "if (!isNum(a.distance) || a.distance <= 0) fail(", "if (!isNum(a.distance)) fail("),
 ('step_before_carry_allowed', "if (j.phase !== 'carry') fail('step: the team is at '", "if (false) fail('step: the team is at '"),
 ('step_while_paused_allowed', "if (j.status === 'paused') fail('step: the team is paused", "if (false) fail('step: the team is paused"),
 ('step_witness_not_checked', "checkSupports(a.witness, j, 'carry', label);\n        needTrue", "needTrue"),
 ('step_does_not_move_pose', "j.pose.s = s;\n        note('step'", "note('step'"),
 ('step_end_not_snapped', "if (Math.abs(s - j.route.length) <= EPS) s = j.route.length;", ""),
 ('arrival_not_checked', "if (a.phase === 'align_dest' && Math.abs(j.pose.s - j.route.length) > EPS) fail(", "if (false) fail("),
 # --- order, state, custody ---
 ('phase_order_unchecked', "if (PHASES[IPI(j.phase) + 1] !== a.phase) fail(", "if (false) fail("),
 ('advance_while_paused', "if (j.status === 'paused') fail('advance: the team is paused", "if (false) fail('advance: the team is paused"),
 ('advance_while_set_down', "if (j.status === 'setdown') fail('advance: the load is set down", "if (false) fail('advance: the load is set down"),
 ('advance_release_allowed', "(a.phase === 'release' ? 'advance: supports are released one at a time with releaseSupport'", "(false ? 'advance: supports are released one at a time with releaseSupport'"),
 ('engage_does_not_mark', "if (a.phase === 'engage') j.engaged = true;", ""),
 ('lift_does_not_move_load', "if (a.phase === 'lift') l.place = 'team:' + j.id;", ""),
 ('lower_does_not_move_load', "if (a.phase === 'lower') l.place = j.dest;", ""),
 ('return_does_not_finish', "if (a.phase === 'return') { j.status = 'done'; release(j); }", ""),
 ('return_keeps_reservation', "if (a.phase === 'return') { j.status = 'done'; release(j); }", "if (a.phase === 'return') { j.status = 'done'; }"),
 ('replay_not_detected_advance', "if (replay(a.completionId, 'advance:' + a.phase, j.id)) return { ok: true, replayed: true };", ""),
 ('completion_not_recorded_advance', "if (a.completionId !== undefined) done.set(a.completionId, { id: a.completionId, op: 'advance:' + a.phase, ref: j.id });", ""),
 ('completion_id_reuse_allowed', "if (c.op !== op || c.ref !== ref) fail(", "if (false) fail("),
 ('advance_logs_before_checks', "const j = jobOf(a.jobId, 'advance');", "const j = jobOf(a.jobId, 'advance'); note('phase', { cause: 'early' });"),
 ('advance_changes_before_witness', "needObj(w, label);\n        checkSupports(w, j, a.phase, label);", "if (a.phase === 'engage') j.engaged = true;\n        needObj(w, label);\n        checkSupports(w, j, a.phase, label);"),
 # --- release ---
 ('release_in_transit_allowed', "if (IPI(j.phase) < P_LOWER) fail('releaseSupport: a support cannot be released in transit;", "if (false) fail('releaseSupport: a support cannot be released in transit;"),
 ('release_twice_allowed', "if (j.released.indexOf(a.anchorId) >= 0) fail(", "if (false) fail("),
 ('release_unknown_anchor_allowed', "if (!has(j.assign, String(a.anchorId))) fail(", "if (false) fail("),
 ('release_replay_not_detected', "if (replay(a.completionId, 'release:' + String(a.anchorId), j.id)) return { ok: true, replayed: true };", ""),
 ('release_needs_no_completion_id', "if (!isId(a.completionId)) fail('releaseSupport: completion id needed');", ""),
 ('release_witness_not_checked', "needTrue(w, ['destSupport', 'stableTarget', c.kind === 'player' ? 'holdReleased' : 'jawsOpen'], label, who);", ""),
 ('release_jaws_not_needed', "c.kind === 'player' ? 'holdReleased' : 'jawsOpen']", "c.kind === 'player' ? 'holdReleased' : 'stableTarget']"),
 ('release_player_hold_not_needed', "c.kind === 'player' ? 'holdReleased' : 'jawsOpen']", "'jawsOpen']"),
 ('release_last_does_not_advance', "if (last) { j.phase = 'release'; j.engaged = false; }", "if (last) { j.engaged = false; }"),
 ('release_first_advances', "const last = j.released.length === Object.keys(j.assign).length;", "const last = j.released.length >= 1;"),
 ('release_not_recorded', "j.released.push(a.anchorId); j.released.sort();", ""),
 # --- creation, reservation, double claims ---
 ('solo_support_allowed', "if (got.length < want.length) fail(", "if (false) fail("),
 ('phantom_anchor_allowed', "for (const k of got) if (want.indexOf(k) < 0) fail(", "for (const k of got) if (false) fail("),
 ('same_carrier_twice_allowed', "if (seen.has(cid)) fail(", "if (false) fail("),
 ('busy_carrier_allowed', "if (mine) fail(", "if (false) fail("),
 ('wrong_tool_allowed', "} else if (TOOLS_FOR[l.kind].indexOf(c.tool) < 0) fail(", "} else if (false) fail("),
 ('beam_may_use_jaw', "beam: ['saddle', 'grapple', 'fork'],", "beam: ['saddle', 'grapple', 'fork', 'jaw'],"),
 ('capacity_ignored', "if (share > c.capacity) fail(", "if (false) fail("),
 ('capacity_off_by_one', "if (share > c.capacity) fail(", "if (share >= c.capacity) fail("),
 ('player_always_allowed', "if (!l.allowPlayer) fail(", "if (false) fail("),
 ('unknown_carrier_allowed', "if (!c) fail(label + ': unknown carrier '", "if (false) fail(label + ': unknown carrier '"),
 ('two_jobs_one_load', "if (loadReserved(l.id)) fail('createTeamJob: load '", "if (false) fail('createTeamJob: load '"),
 ('two_jobs_one_destination', "if (siteTaken(a.dest) || siteReserved(a.dest, null)) fail(", "if (siteTaken(a.dest)) fail("),
 ('destination_occupied_allowed', "if (siteTaken(a.dest) || siteReserved(a.dest, null)) fail(", "if (siteReserved(a.dest, null)) fail("),
 ('dest_equals_source_allowed', "if (a.dest === l.place) fail(", "if (false) fail("),
 ('route_not_validated', "checkRoute(a.route, 'createTeamJob');", ""),
 ('reserve_is_possession', "jobs.set(j.id, j);\n        res.set(j.id, { jobId: j.id, loadId: l.id, dest: a.dest, assign: cp(assign) });", "jobs.set(j.id, j); l.place = 'team:' + j.id;\n        res.set(j.id, { jobId: j.id, loadId: l.id, dest: a.dest, assign: cp(assign) });"),
 ('add_load_on_reserved_site', "if (siteReserved(l.place, null)) fail('addLoad: place '", "if (false) fail('addLoad: place '"),
 ('add_load_on_taken_site', "if (siteTaken(l.place)) fail('addLoad: place '", "if (false) fail('addLoad: place '"),
 ('add_load_duplicate', "if (loads.has(l.id)) fail('addLoad: duplicate load id '", "if (false) fail('addLoad: duplicate load id '"),
 ('long_beam_one_anchor_allowed', "if (l.length > SOLO_LENGTH && ks.length < 2) fail(", "if (false) fail("),
 ('anchor_shares_unchecked', "if (Math.abs(sum - 1) > 1e-6) fail(", "if (false) fail("),
 ('anchor_off_end_allowed', "if (Math.abs(a.offset) > l.length / 2 + EPS) fail(", "if (false) fail("),
 ('anchor_collision_allowed', "if (offs.has(a.offset)) fail(", "if (false) fail("),
 ('player_limits_unchecked', "if (c.capacity > PLAYER_MAX_CAPACITY) fail(", "if (false) fail("),
 ('player_speed_unchecked', "if (c.maxSpeed > PLAYER_MAX_SPEED) fail(", "if (false) fail("),
 ('duplicate_carrier_allowed', "if (carriers.has(c.id)) fail('registerCarrier: duplicate carrier id ' + c.id);", ""),
 ('swap_while_reserved', "if (carrierHeld(c.id)) fail('swapTool:", "if (false) fail('swapTool:"),
 ('swap_player_allowed', "if (c.kind !== 'robot') fail('swapTool: the player has no tool to swap');", ""),
 ('swap_does_not_log_from', "note('tool', { carrier: c.id, from, to: a.tool, cause: a.cause });", "note('tool', { carrier: c.id, to: a.tool, cause: a.cause });"),
 ('swap_unknown_tool_allowed', "if (TOOL_IDS.indexOf(a.tool) < 0) fail('swapTool: unknown tool '", "if (false) fail('swapTool: unknown tool '"),
 # --- faults, stop, lowering, recovery, abort ---
 ('fault_battery_not_checked', "if (w[k] >= BATTERY_MOVE) fail(", "if (false) fail("),
 ('fault_battery_boundary', "if (w[k] >= BATTERY_MOVE) fail(", "if (w[k] > BATTERY_MOVE) fail("),
 ('fault_traction_not_checked', "if (w.tractionLost !== true) fail(", "if (false) fail("),
 ('fault_from_stranger', "if (!anchor) fail('reportFault: '", "if (false) fail('reportFault: '"),
 ('fault_unknown_kind_allowed', "if (FAULTS.indexOf(a.fault) < 0) fail('reportFault: fault must be battery or traction');", ""),
 ('fault_does_not_pause', "j.status = 'paused'; j.pause = { carrierId: c.id, fault: a.fault };", "j.pause = { carrierId: c.id, fault: a.fault };"),
 ('fault_while_paused_ok', "if (j.status !== 'active') fail('reportFault: job is ' + j.status);", ""),
 ('player_traction_fault', "if (c.kind === 'player') fail(label + ': the player has no traction to lose');", ""),
 ('resume_when_not_paused', "if (j.status !== 'paused') fail('resume: job is '", "if (false) fail('resume: job is '"),
 ('resume_witness_unchecked', "checkSupports(a.witness, j, 'resume', label);", ""),
 ('resume_keeps_pause', "const was = j.pause; j.status = 'active'; j.pause = null;", "const was = j.pause; j.status = 'active';"),
 ('lower_without_pause', "if (j.status !== 'paused') fail('lowerToSupport: the team must be paused first", "if (false) fail('lowerToSupport: the team must be paused first"),
 ('lower_not_carried_allowed', "if (l.place !== 'team:' + j.id) fail('lowerToSupport: the load is not being carried", "if (false) fail('lowerToSupport: the load is not being carried"),
 ('lower_to_destination_allowed', "if (a.siteId === j.dest) fail(", "if (false) fail("),
 ('lowering_witness_dropped', "needTrue(w, LOWER_SHARED, label, '');", ""),
 ('lowering_support_not_needed', "const LOWER_SHARED = ['siteReachable', 'destSupport', 'stableTarget', 'supportedWhileLowering'];", "const LOWER_SHARED = ['siteReachable', 'stableTarget', 'supportedWhileLowering'];"),
 ('lowering_stable_not_needed', "const LOWER_SHARED = ['siteReachable', 'destSupport', 'stableTarget', 'supportedWhileLowering'];", "const LOWER_SHARED = ['siteReachable', 'destSupport', 'supportedWhileLowering'];"),
 ('lowering_distance_ignored', "needNum(w, 'siteDistance', 'max', MAX_LOWER_DISTANCE, label, '');", ""),
 ('lowering_unknown_site_allowed', "if (!sites.has(siteId)) fail(label + ': '", "if (false) fail(label + ': '"),
 ('lowering_onto_taken_site', "if (siteTaken(siteId)) fail(label + ': support '", "if (false) fail(label + ': support '"),
 ('lowering_onto_reserved_site', "if (siteReserved(siteId, null)) fail(label + ': support '", "if (false) fail(label + ': support '"),
 ('lowering_reason_loses_rescue_note', "'; the load stays supported by the whole team until rescue'", "''"),
 ('lowering_does_not_move_load', "l.place = a.siteId; j.status = 'setdown'; j.pause = null;", "j.status = 'setdown'; j.pause = null;"),
 ('lowering_location_not_recorded', "j.setDown = { siteId: a.siteId, secured: false, fromPhase, progress: j.pose.s };", "j.setDown = { siteId: a.siteId, secured: false, fromPhase, progress: 0 };"),
 ('secure_needs_no_witness', "needTrue(a.witness, ['loadSecured', 'stableTarget'], 'secureLoad', '');", ""),
 ('secure_stable_not_needed', "needTrue(a.witness, ['loadSecured', 'stableTarget'], 'secureLoad', '');", "needTrue(a.witness, ['loadSecured'], 'secureLoad', '');"),
 ('secure_twice_allowed', "if (j.status !== 'setdown' || j.setDown.secured) fail('secureLoad:", "if (j.status !== 'setdown') fail('secureLoad:"),
 ('secure_keeps_supports', "j.setDown.secured = true; j.assign = {}; j.engaged = false; j.released = [];\n        res.get(j.id).assign = {};", "j.setDown.secured = true;"),
 ('secure_releases_load_reservation', "res.get(j.id).assign = {};\n        note('secure'", "res.delete(j.id);\n        note('secure'"),
 ('recover_before_secured', "if (j.status !== 'setdown' || !j.setDown.secured) fail(", "if (j.status !== 'setdown') fail("),
 ('recover_skips_assign_check', "checkAssign(l, a.assign, 'recoverJob', j.id);", ""),
 ('recover_route_not_checked', "checkRoute(a.route, 'recoverJob');", ""),
 ('recover_does_not_restart', "j.phase = 'request'; j.status = 'active'; j.source = at;", "j.status = 'active'; j.source = at;"),
 ('recover_keeps_old_route', "j.assign = assign; j.route = { length: a.route.length, turns: a.route.turns }; j.pose = { s: 0, heading: 0 };", "j.assign = assign; j.pose = { s: 0, heading: 0 };"),
 ('recover_keeps_old_pose', "j.pose = { s: 0, heading: 0 };\n        j.phase = 'request';", "\n        j.phase = 'request';"),
 ('recover_does_not_reserve_new', "res.get(j.id).assign = cp(assign);", ""),
 ('recover_count_not_kept', "j.recoveries += 1;", ""),
 ('abort_needs_no_witness', "if (!isObj(a.witness)) fail('abortJob: no safe set-down witnessed;", "if (false) fail('abortJob: no safe set-down witnessed;"),
 ('abort_lowering_unchecked', "checkLowering(a.witness, a.siteId, j, 'abortJob');", ""),
 ('abort_does_not_move_load', "l.place = a.siteId;\n        }\n        const phase = j.phase;", "}\n        const phase = j.phase;"),
 ('abort_keeps_reservation', "j.status = 'aborted'; j.setDown = null; release(j);", "j.status = 'aborted'; j.setDown = null;"),
 ('abort_keeps_supports', "function release(j) { res.delete(j.id); j.assign = {}; j.engaged = false; j.released = []; j.pause = null; }", "function release(j) { res.delete(j.id); j.engaged = false; j.released = []; j.pause = null; }"),
 ('abort_finished_job_allowed', "if (LIVE.indexOf(j.status) < 0) fail('abortJob: job is '", "if (false) fail('abortJob: job is '"),
 ('abort_keeps_set_down_record', "j.status = 'aborted'; j.setDown = null; release(j);", "j.status = 'aborted'; release(j);"),
 # --- log, snapshot, restore ---
 ('log_numbers_start_at_zero', "n: logArr.length + 1, type", "n: logArr.length, type"),
 ('restore_forgets_log', "logArr.push(cp(e));\n    });", "});"),
 ('restore_allows_log_gap', "e.n !== i + 1 ||", ""),
 ('restore_allows_blank_cause', "typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at '", "typeof e.cause !== 'string') fail('bad log at '"),
 ('snapshot_drops_reservations', "jobs: api.jobs(), reservations: api.reservations(),", "jobs: api.jobs(), reservations: [],"),
 ('snapshot_drops_completions', "completions: Array.from(done.values()).sort(byId).map(cp), log: logArr.map(cp)", "completions: [], log: logArr.map(cp)"),
 ('snapshot_drops_jobs', "loads: api.loads(), jobs: api.jobs(),", "loads: api.loads(), jobs: [],"),
 ('restore_drops_completions', "done.set(c.id, cp(c));\n    }", "}"),
 ('restore_allows_duplicate_carrier', "if (carriers.has(c.id)) fail('bad carrier: duplicate id ' + c.id);", ""),
 ('restore_allows_duplicate_load', "if (loads.has(l.id)) fail('bad load: duplicate id ' + l.id);", ""),
 ('restore_allows_shared_place', "if (placeOwner.has(l.place)) fail('two loads share one place: ' + l.place);", ""),
 ('restore_allows_orphan_carry', "if (!jj || jj.loadId !== l.id) fail('load ' + l.id + ' is carried by a team job that does not exist');", ""),
 ('restore_allows_view_fields_on_load', "if (Object.keys(l).sort().join() !== 'allowPlayer,anchors,id,kind,length,mass,place,width') fail(", "if (false) fail("),
 ('restore_allows_view_fields_on_job', "if (Object.keys(j).sort().join() !== 'assign,dest,engaged,id,loadId,pause,phase,pose,recoveries,released,route,setDown,source,status') fail(", "if (false) fail("),
 ('restore_allows_orphan_reservation', "if (!!r !== live) fail(", "if (false) fail("),
 ('restore_allows_reservation_mismatch', "if (r.loadId !== j.loadId || r.dest !== j.dest || J(r.assign) !== J(j.assign) ||", "if (false ||"),
 ('restore_allows_two_jobs_one_load', "if (heldLoad.has(j.loadId) || heldDest.has(j.dest)) fail(", "if (false) fail("),
 ('restore_allows_carrier_in_two_jobs', "if (heldCarrier.has(cid)) fail('carrier ' + cid + ' is in two jobs');", ""),
 ('restore_allows_wrong_anchors', "if (ks.join() !== anchorIds(l).join()) fail(", "if (false) fail("),
 ('restore_allows_wrong_engaged', "if (j.engaged !== (pi >= P_ENGAGE && pi <= P_LOWER)) fail(", "if (false) fail("),
 ('restore_allows_load_in_wrong_place', "if (l.place !== want) fail(", "if (false) fail("),
 ('restore_allows_pose_before_carry', "if (j.pose.s !== 0) fail('job ' + j.id + ' moved before carrying');", ""),
 ('restore_allows_pose_off_route', "if (j.pose.s < 0 || j.pose.s > j.route.length + EPS) fail('job ' + j.id + ' is outside its route');", ""),
 ('restore_allows_fault_unpaused', "} else if (j.pause !== null) fail(", "} else if (false) fail("),
 ('restore_allows_pause_without_fault', "if (!isObj(j.pause) || FAULTS.indexOf(j.pause.fault) < 0 ||", "if (false ||"),
 ('restore_allows_setdown_on_active', "if (j.status !== 'setdown' && j.setDown !== null) fail(", "if (false) fail("),
 ('restore_allows_setdown_elsewhere', "if (l.place !== sd.siteId || !sites.has(sd.siteId)) fail(", "if (false) fail("),
 ('restore_allows_done_with_supports', "if (Object.keys(j.assign).length || j.engaged || j.released.length) fail('job ' + j.id + ' is over but still holds supports');", ""),
 ('restore_allows_done_elsewhere', "if (j.status === 'done' && (j.phase !== 'return' || l.place !== j.dest)) fail(", "if (false) fail("),
 ('restore_allows_wrong_releases', "if (pi === P_LOWER ? j.released.length >= ks.length :", "if (false ? j.released.length >= ks.length :"),
 ('restore_allows_secured_with_supports', "if (secured) { if (Object.keys(j.assign).length || j.engaged) fail(", "if (secured) { if (false) fail("),
 ('restore_allows_live_return', "if (j.phase === 'return') fail('a live job cannot be past release');", ""),
 # --- aliasing and misc ---
 ('reads_alias_loads', "loads: () => Array.from(loads.values()).sort(byId).map(cp),", "loads: () => Array.from(loads.values()).sort(byId),"),
 ('reads_alias_jobs', "job: (id) => (jobs.has(id) ? cp(jobs.get(id)) : null),", "job: (id) => (jobs.has(id) ? jobs.get(id) : null),"),
 ('job_aliases_assign_input', "const j = { id: a.jobId, loadId: l.id, dest: a.dest, assign,", "const j = { id: a.jobId, loadId: l.id, dest: a.dest, assign: a.assign,"),
 ('load_aliases_anchor_input', "anchors: cp(a.anchors || {}), place: a.place };", "anchors: a.anchors || {}, place: a.place };"),
 ('witness_gets_modified', "const l = loads.get(j.loadId), label = 'advance ' + a.phase, w = a.witness;", "const l = loads.get(j.loadId), label = 'advance ' + a.phase, w = a.witness; if (w) w.used = true;"),
 ('delivered_counts_aborted', "filter((j) => j.status === 'done').map(", "filter((j) => j.status === 'done' || j.status === 'aborted').map("),
 ('ids_may_contain_colons', "const ID = /^[A-Za-z0-9_-]+$/;", "const ID = /^.+$/;"),
]

def run(cwd):
    for t in TESTS:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True)
        out = (p.stdout + p.stderr)
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''

def main():
    src = open(os.path.join(HERE, 'team.js')).read()
    # the good version must pass first
    t, code, fl, _ = run(HERE)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    caught = 0; bad = []
    for name, old, new in M:
        if src.count(old) != 1:
            print('%-36s BAD MUTATION TEXT (found %d times)' % (name, src.count(old))); bad.append(name); continue
        d = tempfile.mkdtemp(prefix='mut_')
        try:
            shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
            shutil.copy(os.path.join(HERE, 'package.json'), d)
            open(os.path.join(d, 'team.js'), 'w').write(src.replace(old, new, 1))
            t, code, fl, last = run(d)
            if code != 0 and fl:
                caught += 1; print('%-36s CAUGHT  %s' % (name, fl[:95]))
            else:
                bad.append(name); print('%-36s SURVIVED (exit=%s, no plain FAIL line) %s' % (name, code, last[:60]))
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    sys.exit(0 if caught == len(M) else 1)

main()
