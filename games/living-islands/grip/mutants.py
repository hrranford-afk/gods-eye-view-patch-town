#!/usr/bin/env python3
"""Mutant check for grip/grip_model.js. Copies grip/ to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the locked test (tests/test_grip.js). Every mutant must be caught.
Run: python3 grip/mutants.py"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))

# (name, old text (must occur exactly once), new text)
M = [
 # ---- the rules table ----
 ('phase_order_swapped', "'seat', 'lift', 'carry', 'lower', 'release', 'done'];\nconst TOOL_FOR", "'lift', 'seat', 'carry', 'lower', 'release', 'done'];\nconst TOOL_FOR"),
 ('rope_gets_grapple', "rope: 'pinch', glass", "rope: 'grapple', glass"),
 ('glass_gets_magnet', "glass: 'suction', metal", "glass: 'magnet', metal"),
 ('long_beam_allowed_solo', "SOLO_MAX_LEN: 2.0,", "SOLO_MAX_LEN: 9.0,"),
 ('length_check_dropped', "if (num(p.len)) need(p.len <= C.SOLO_MAX_LEN,", "if (false) need(p.len <= C.SOLO_MAX_LEN,"),
 ('tool_mass_limit_dropped', "need(p.mass <= T.maxMass,", "need(true,"),
 ('robot_payload_ignored', "if (r) need(p.mass <= r.payload,", "if (false) need(p.mass <= r.payload,"),
 ('short_stub_allowed', "need(p.len >= T.span + 2 * T.edge,", "need(p.len >= 0,"),
 ('com_at_end_allowed', "need(Math.abs(p.com) <= p.len / 2 - T.span / 2 - T.edge,", "need(true,"),
 ('wide_plank_allowed', "need(p.wid <= T.open - .02,", "need(true,"),
 ('jaws_not_about_com', "points: [{ along: p.com - T.span / 2 }, { along: p.com + T.span / 2 }]", "points: [{ along: -T.span / 2 }, { along: T.span / 2 }]"),
 ('jaws_one_point', "points: [{ along: p.com - T.span / 2 }, { along: p.com + T.span / 2 }]", "points: [{ along: p.com - T.span / 2 }, { along: p.com - T.span / 2 }]"),
 ('thick_bundle_allowed', "need(2 * p.tube <= T.open - .02,", "need(true,"),
 ('pinch_no_squeeze_planned', "close: 2 * p.tube - T.squeezeMin };", "close: 2 * p.tube };"),
 ('sandy_glass_allowed', "need(p.surface === 'clean',", "need(true,"),
 ('small_pane_allowed', "need(p.len / 2 >= T.dx + T.cupR && p.wid / 2 >= T.dz + T.cupR,", "need(true,"),
 ('three_cups', "for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push({ u: sx * T.dx, v: sz * T.dz });", "for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push({ u: sx * T.dx, v: T.dz });"),
 ('non_ferrous_allowed', "need(p.ferrous === true,", "need(true,"),
 ('magnet_plan_no_safety', "need(holdForce(0) >= p.mass * C.G * T.safety, p.id + ' is too heavy for the magnet", "need(true, p.id + ' is too heavy for the magnet"),
 ('magnet_force_ignores_gap', "TOOLS.magnet.force - TOOLS.magnet.gapLoss * Math.max(0, gap) * 1000", "TOOLS.magnet.force - 0 * Math.max(0, gap)"),
 # ---- adding things ----
 ('duplicate_piece_allowed', "need(!L.pieces[o.id], 'piece ' + o.id + ' is already known');", ""),
 ('duplicate_robot_allowed', "need(!L.robots[o.id], 'robot ' + o.id + ' is already known');", ""),
 ('unknown_kind_allowed', "need(KINDS.includes(o.kind), 'piece ' + o.id + ' has no known kind');", ""),
 ('piece_may_start_in_tool', "need(typeof o.place === 'string' && /^rest:/.test(o.place) && ID.test(o.place),", "need(typeof o.place === 'string',"),
 ('massless_piece_allowed', "need(num(o.mass) && o.mass > 0,", "need(true,"),
 ('reach_window_unchecked', "o.reachMin >= 0 && o.reachMax > o.reachMin,", "o.reachMin >= 0,"),
 ('ferrous_by_default', "p.ferrous = o.ferrous === true;", "p.ferrous = true;"),
 ('glass_clean_by_default', "p.surface = o.surface === 'clean' ? 'clean' : String(o.surface || 'unknown');", "p.surface = 'clean';"),
 # ---- tool heads ----
 ('tool_change_while_holding', "need(!r.grip, rid + ' is holding a piece: it cannot change its tool head now');", ""),
 ('unknown_tool_allowed', "need(TOOLS[tool], 'no tool called ' + tool);", ""),
 ('remount_same_tool_allowed', "need(r.tool !== tool, rid + ' already carries the ' + tool);", ""),
 ('wrong_tool_allowed', "need(r.tool === pl.tool,", "need(true,"),
 ('remeasure_while_holding', "need(!r.grip, rid + ' is holding a piece: its reach cannot be measured again now');", ""),
 ('remeasure_unchecked', "need(num(lo) && num(hi) && lo >= 0 && hi > lo, 'robot ' + rid + ' needs a reach window in metres');", ""),
 ('remeasure_ignored_far', "r.reachMin = lo; r.reachMax = hi; say(L, 'robot', rid", "r.reachMin = lo; say(L, 'robot', rid"),
 ('remeasure_ignored_near', "r.reachMin = lo; r.reachMax = hi; say(L, 'robot', rid", "r.reachMax = hi; say(L, 'robot', rid"),
 ('remeasure_not_logged', "r.reachMin = lo; r.reachMax = hi; say(L, 'robot', rid, null, null, rid + ' arm measured again: reach ' + f2(lo) + ' to ' + f2(hi) + ' m', t); return true;", "r.reachMin = lo; r.reachMax = hi; return true;"),
 # ---- begin ----
 ('double_take', "need(!p.res, p.id + ' is already taken by ' + p.res);", ""),
 ('two_grips_one_robot', "need(!r.grip, r.id + ' already has a grip in hand');", ""),
 ('begin_does_not_reserve', "r.grip = id; p.res = r.id;", "r.grip = id;"),
 ('begin_without_time', "need(num(o.t), 'begin needs the time');", ""),
 ('begin_logs_nothing', "say(L, 'phase', r.id, p.id, 'approach', r.id + ' goes for '", "void (r.id + ' goes for '"),
 # ---- reach ----
 ('unfold_moving_ok', "need(w.still === true, 'the robot is still moving: the arm stays folded');", ""),
 ('unfold_heading_ignored', "need(typeof w.yawErr === 'number' && Math.abs(w.yawErr) <= C.YAW_TOL, 'the robot has not turned its arm side to the piece');\n    return r.id", "return r.id"),
 ('reach_folded_ok', "need(num(w.unfolded) && w.unfolded >= C.UNFOLDED, 'the arm is not unfolded yet');", ""),
 ('unfolded_threshold_low', "UNFOLDED: .95,", "UNFOLDED: .5,"),
 ('unfold_phase_dropped', "const PHASES = ['approach', 'unfold', 'reach',", "const PHASES = ['approach', 'reach',"),
 ('claws_none_ok', "need(r && (r.claws || 0) >= T.need,", "need(true,"),
 ('claws_any_kind', "need(T.kinds.includes(p.kind), 'the ' + own + ' grip does not take ' + p.kind);", ""),
 ('claws_any_tool', "need(T && T.need, own + ' is not a claw grip');", "need(T, own + ' is not a claw grip');"),
 ('claws_three_ok', "need(o.claws === undefined || [0, 1, 2].includes(o.claws), 'robot ' + o.id + ': claws is 0, 1 or 2');", ""),
 ('claws_not_stored', "grip: null, claws: o.claws || 0 };", "grip: null, claws: 0 };"),
 ('claws_gap_ignored', "need(j.every(q => Math.abs(q.gap) <= C.CONTACT), 'a claw is not pressing", "need(true, 'a claw is not pressing"),
 ('claws_gap_one_sided', "need(j.every(q => Math.abs(q.gap) <= C.CONTACT), 'a claw is not pressing", "need(j.every(q => q.gap <= C.CONTACT), 'a claw is not pressing"),
 ('claws_one_measured_ok', "need(Array.isArray(j) && 2 === j.length && j.every(q => q && num(q.gap) && num(q.along)), 'both claws must be measured');", "need(Array.isArray(j), 'both claws must be measured');"),
 ('claws_same_end_ok', "need(j[0].along * j[1].along < 0 && j.every(", "need(j.every("),
 ('claws_side_ok', "need(j[0].along * j[1].along < 0 && j.every(q => Math.abs(Math.abs(q.along) - p.len / 2) <= C.CONTACT + 1e-9), 'the claws are not on the two ends of the timber');", "need(j[0].along * j[1].along < 0, 'the claws are not on the two ends of the timber');"),
 ('claws_com_ignored', "need(p.com >= lo + C.COM_MARGIN && p.com <= hi - C.COM_MARGIN, 'the centre of mass is not between the two claws');", ""),
 ('claws_level_ignored', "need(num(w.level) && Math.abs(w.level) <= T.level, 'the two claws are not level: the timber would slide out');", ""),
 ('claws_level_loose', "need: 2, level: .03,", "need: 2, level: .3,"),
 ('claws_too_heavy_ok', "claws: { kinds: ['planks'], maxMass: 20,", "claws: { kinds: ['planks'], maxMass: 200,"),
 ('claw_thick_ok', "need(p.tube * 2 <= T.open - .02, p.id + ': the bundle is too thick for the open claw');", ""),
 ('claw_no_squeeze_check', "if (g.tool === 'pinch' || g.tool === 'claw') {", "if (g.tool === 'pinch') {"),
 ('claw_needs_mounted_tool', "if (!o.tool) need(r.tool === pl.tool,", "need(r.tool === pl.tool,"),
 ('reach_max_ignored', "need(w.standDist <= r.reachMax,", "need(true,"),
 ('reach_min_ignored', "need(w.standDist >= r.reachMin,", "need(true,"),
 ('reach_unmeasured_ok', "need(num(w.standDist), 'no measured distance from the arm to the grip point');", ""),
 ('turn_ignored', "need(num(w.yawErr) && Math.abs(w.yawErr) <= C.YAW_TOL,", "need(true,"),
 ('turn_one_sided', "need(num(w.yawErr) && Math.abs(w.yawErr) <= C.YAW_TOL,", "need(num(w.yawErr) && w.yawErr <= C.YAW_TOL,"),
 # ---- seat ----
 ('hand_far_ok', "need(num(w.handDist) && w.handDist <= C.HAND_TOL,", "need(true,"),
 ('hand_tolerance_wide', "HAND_TOL: .02,", "HAND_TOL: .2,"),
 ('instant_close', "need(t - g.since >= T.closeT - 1e-9,", "need(true,"),
 ('align_ignored', "if (g.tool !== 'magnet') need(num(w.alignErr) && Math.abs(w.alignErr) <= C.ALIGN_TOL,", "if (false) need(num(w.alignErr) && Math.abs(w.alignErr) <= C.ALIGN_TOL,"),
 ('align_one_sided', "if (g.tool !== 'magnet') need(num(w.alignErr) && Math.abs(w.alignErr) <= C.ALIGN_TOL,", "if (g.tool !== 'magnet') need(num(w.alignErr) && w.alignErr <= C.ALIGN_TOL,"),
 ('magnet_needs_align', "if (g.tool !== 'magnet') need(num(w.alignErr)", "if (true) need(num(w.alignErr)"),
 ('one_jaw_enough', "need(Array.isArray(j) && j.length === 2 && j.every(", "need(Array.isArray(j) && j.length >= 1 && j.every("),
 ('jaw_open_ok', "need(j.every(q => q.gap <= C.CONTACT), 'a jaw pair is not touching", "need(j.some(q => q.gap <= C.CONTACT), 'a jaw pair is not touching"),
 ('jaw_off_end_ok', "need(j.every(q => Math.abs(q.along) <= p.len / 2 - T.edge / 2),", "need(true,"),
 ('com_not_straddled_ok', "need(lo + C.COM_MARGIN <= p.com && p.com <= hi - C.COM_MARGIN,", "need(lo + C.COM_MARGIN <= p.com,"),
 ('com_not_straddled_ok_2', "need(lo + C.COM_MARGIN <= p.com && p.com <= hi - C.COM_MARGIN,", "need(p.com <= hi - C.COM_MARGIN,"),
 ('pinch_no_squeeze', "need(w.padGap <= 2 * p.tube - T.squeezeMin + 1e-9,", "need(w.padGap <= 2 * p.tube + 1e-9,"),
 ('pinch_crush_ok', "need(w.padGap >= 2 * p.tube * T.crush,", "need(true,"),
 ('pinch_unmeasured_ok', "need(num(w.padGap), 'the gripper opening must be measured');", "if (!num(w.padGap)) w = Object.assign({}, w, { padGap: .13 });"),
 ('three_cups_enough', "c.length === T.cups && c.every(", "c.length >= 3 && c.every("),
 ('cup_unsealed_ok', "need(c.every(q => q.vac >= T.vacMin),", "need(c.some(q => q.vac >= T.vacMin),"),
 ('cup_off_glass_ok', "need(c.every(q => q.gap <= C.CONTACT), 'a cup is not on the glass');", ""),
 ('cup_over_edge_ok', "need(c.every(q => Math.abs(q.u) <= p.len / 2 - T.cupR && Math.abs(q.v) <= p.wid / 2 - T.cupR),", "need(true,"),
 ('cup_side_edge_ok', "Math.abs(q.u) <= p.len / 2 - T.cupR && Math.abs(q.v) <= p.wid / 2 - T.cupR),", "Math.abs(q.u) <= p.len / 2 - T.cupR),"),
 ('cups_beside_com_ok', "p.com <= Math.max.apply(null, us) - C.COM_MARGIN && Math.min.apply(null, vs) < 0 && Math.max.apply(null, vs) > 0,", "p.com <= Math.max.apply(null, us) - C.COM_MARGIN,"),
 ('cups_one_end_ok', "need(Math.min.apply(null, us) + C.COM_MARGIN <= p.com && ", "need("),
 ('vacuum_threshold_low', "vacMin: .6,", "vacMin: .2,"),
 ('magnet_off_ok', "need(w.on === true, 'the magnet is not switched on');", ""),
 ('magnet_gap_ok', "need(num(w.faceGap) && w.faceGap <= C.CONTACT,", "need(num(w.faceGap),"),
 ('magnet_seat_no_force_check', "need(holdForce(w.faceGap) >= p.mass * C.G * T.safety, 'the magnet does not hold '", "need(true, 'the magnet does not hold '"),
 ('custody_not_taken_at_seat', "if (to === 'seat') p.place = 'tool:' + r.id;", ""),
 ('custody_taken_at_reach', "if (to === 'seat') p.place = 'tool:' + r.id;", "if (to === 'reach' || to === 'seat') p.place = 'tool:' + r.id;"),
 # ---- lift, carry ----
 ('lift_with_slip', "need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece is slipping in the tool (' + (num(w.slip) ? mm(w.slip) : 'not measured') + ')');\n    need(num(w.rise)", "need(true, '');\n    need(num(w.rise)"),
 ('lift_without_rise', "need(num(w.rise) && w.rise >= C.RISE_MIN,", "need(true,"),
 ('lift_instant', "need(t - g.since >= C.SETTLE - 1e-9,", "need(true,"),
 ('carry_low_ok', "need(num(w.clear) && w.clear >= C.LIFT_CLEAR,", "need(num(w.clear),"),
 ('carry_clear_shrunk', "LIFT_CLEAR: .10,", "LIFT_CLEAR: .05,"),
 ('carry_clear_grown', "LIFT_CLEAR: .10,", "LIFT_CLEAR: .12,"),
 ('carry_unmeasured_ok', "need(num(w.clear) && w.clear >= C.LIFT_CLEAR,", "need(!num(w.clear) || w.clear >= C.LIFT_CLEAR,"),
 ('carry_with_slip', "need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece is slipping in the tool (' + (num(w.slip) ? mm(w.slip) : 'not measured') + ')');\n    need(num(w.clear)", "need(true, '');\n    need(num(w.clear)"),
 # ---- lower, release, done ----
 ('lower_onto_taken_place', "need(w.dest === 'rest:shore' || !Object.values(L.pieces).some(q => q.place === w.dest),", "need(true,"),
 ('lower_off_mark_ok', "need(num(w.horiz) && w.horiz <= C.PLACE_TOL,", "need(true,"),
 ('lower_no_dest_ok', "need(typeof w.dest === 'string' && /^rest:/.test(w.dest) && ID.test(w.dest), 'no destination place named');", "need(typeof w.dest === 'string', 'no destination place named');"),
 ('lower_with_slip', "need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece is slipping in the tool');", ""),
 ('dest_not_recorded', "if (to === 'lower') g.dest = w.dest;", ""),
 ('drop_from_height', "need(num(w.bottomGap) && Math.abs(w.bottomGap) <= C.REST_TOL,", "need(num(w.bottomGap) && w.bottomGap <= .2,"),
 ('pushed_into_support', "need(num(w.bottomGap) && Math.abs(w.bottomGap) <= C.REST_TOL,", "need(num(w.bottomGap) && w.bottomGap <= C.REST_TOL,"),
 ('release_unmeasured_ok', "need(num(w.bottomGap) && Math.abs(w.bottomGap) <= C.REST_TOL,", "need(!num(w.bottomGap) || Math.abs(w.bottomGap) <= C.REST_TOL,"),
 ('release_with_slip', "need(num(w.slip) && w.slip <= C.SLIP_TOL, 'the piece slipped in the tool on the way down');", ""),
 ('custody_not_returned', "if (to === 'release') p.place = g.dest;", ""),
 ('custody_returned_early', "if (to === 'lower') g.dest = w.dest;", "if (to === 'lower') { g.dest = w.dest; p.place = g.dest; }"),
 ('done_instant', "need(t - g.since >= T.openT - 1e-9,", "need(true,"),
 ('done_tool_closed', "need(w.open === true, 'the tool is still closed on the piece');", ""),
 ('done_hand_on_piece', "need(num(w.handClear) && w.handClear >= C.HAND_CLEAR,", "need(true,"),
 ('done_piece_dragged', "need(num(w.moved) && w.moved <= C.SLIP_TOL,", "need(true,"),
 ('robot_not_freed', "if (to === 'done') { r.grip = null; p.res = null; }", "if (to === 'done') { p.res = null; }"),
 ('piece_not_freed', "if (to === 'done') { r.grip = null; p.res = null; }", "if (to === 'done') { r.grip = null; }"),
 ('robot_freed_at_release', "if (to === 'release') p.place = g.dest;", "if (to === 'release') { p.place = g.dest; r.grip = null; p.res = null; }"),
 # ---- the ledger itself ----
 ('phase_skip_allowed', "need(PHASES[i + 1] === to,", "need(PHASES.indexOf(to) > i,"),
 ('time_backwards_ok', "need(num(t) && t >= g.since - 1e-9, 'time must not run backwards');", ""),
 ('time_not_kept', "g.phase = to; g.since = t; g.w[to] = snap;", "g.phase = to; g.w[to] = snap;"),
 ('refusal_still_changes', "const cause = CHECK[to](L, g, r, p, w, t);", "L.touched = (L.touched || 0) + 1; const cause = CHECK[to](L, g, r, p, w, t);"),
 ('witness_kept_by_reference', "g.phase = to; g.since = t; g.w[to] = snap;", "g.phase = to; g.since = t; g.w[to] = w;"),
 ('phase_not_logged', "say(L, 'phase', r.id, p.id, to, cause, t, { grip: gid });", ""),
 ('cause_not_logged', "say(L, 'phase', r.id, p.id, to, cause, t, { grip: gid });", "say(L, 'phase', r.id, p.id, to, '', t, { grip: gid });"),
 ('log_gap', "L.n++; const e = Object.assign({ n: L.n,", "L.n += (type === 'mount' ? 2 : 1); const e = Object.assign({ n: L.n,"),
 ('unknown_grip_ok', "const g = L.grips[gid]; need(g, 'no grip ' + gid);", "const g = L.grips[gid] || Object.values(L.grips)[0]; need(g, 'no grip ' + gid);"),
 ('restore_skips_audit', "throw new Error('grip: not a grip ledger'); audit(L); return L; }", "throw new Error('grip: not a grip ledger'); return L; }"),
 ('restore_takes_anything', "if (!L || L.v !== 1 || !Array.isArray(L.log)) throw new Error('grip: not a grip ledger');", "if (!L) throw new Error('grip: not a grip ledger'); if (!Array.isArray(L.log)) return L;"),
 ('audit_log_gap_blind', "L.log.forEach((e, i) => { if (e.n !== i + 1) bad('the log has a gap at line ' + (i + 1)); });", ""),
 ('audit_log_count_blind', "if (L.log.length !== L.n) bad(", "if (false) bad("),
 ('audit_two_in_tool_blind', "if (held[rid]) bad(rid + ' holds two pieces');", ""),
 ('audit_place_blind', "if (typeof p.place !== 'string' || !/^(rest|tool):/.test(p.place)) bad(p.id + ' is nowhere');", ""),
 ('edge_place_shared_lower', "need(w.dest === 'rest:shore' || !Object.values(L.pieces).some(q => q.place === w.dest),", "need(/^rest:(shore|edge:)/.test(w.dest) || !Object.values(L.pieces).some(q => q.place === w.dest),"),
 ('edge_place_shared_add', "if (o.place !== 'rest:shore') need(!Object.values(L.pieces)", "if (!/^rest:(shore|edge:)/.test(o.place)) need(!Object.values(L.pieces)"),
 ('audit_edge_place_blind', "if (places[p.place]) bad('two pieces lie at ' + p.place);", "if (places[p.place] && !/^rest:edge:/.test(p.place)) bad('two pieces lie at ' + p.place);"),
 ('audit_shared_place_blind', "if (places[p.place]) bad('two pieces lie at ' + p.place);", ""),
 ('audit_tool_without_grip_blind', "if (!g || g.piece !== p.id || !['seat', 'lift', 'carry', 'lower'].includes(g.phase)) bad(p.id + ' is in the tool of ' + rid + ' with no grip that holds it');", ""),
 ('audit_reservation_blind', "if (!r || !r.grip || L.grips[r.grip].piece !== p.id) bad(p.id + ' is reserved by nobody');", ""),
 ('audit_tool_swap_blind', "if (TOOLS[g.tool].need ? (r.claws || 0) < TOOLS[g.tool].need : g.tool !== r.tool) bad(r.id + ' grips with a tool it does not carry');", ""),
 ('audit_phase_place_blind', "if (inTool !== (p.place === 'tool:' + r.id)) bad(g.piece + ' is at ' + p.place + ' in phase ' + g.phase);", ""),
 ('audit_missing_grip_blind', "if (Object.keys(L.grips).length !== L.gseq) bad('a grip record is missing');", ""),
 ('audit_foreign_grip_blind', "if (!g || g.robot !== r.id || g.phase === 'done' || g.phase === 'gaveup' || g.phase === 'left') bad(r.id + ' points at a grip that is not its own open grip');", "if (!g) continue;"),
 ('audit_unreserved_held_blind', "if (!p || p.res !== r.id) bad(r.id + ' grips a piece that is not reserved for it');", ""),
 ('audit_open_grip_blind', "if (g.phase !== 'done' && g.phase !== 'gaveup' && g.phase !== 'left' && L.robots[g.robot].grip !== g.id) bad('grip ' + g.id + ' is open but its robot does not hold it');", ""),
 # ---- give up ----
 ('giveup_any_phase', "need(['approach', 'unfold', 'reach'].includes(g.phase), 'a grip in phase '", "need(true, 'a grip in phase '"),
 ('giveup_tries_not_counted', "need(Number.isInteger(w.tries) && w.tries >= C.GIVE_UP_TRIES,", "need(true,"),
 ('giveup_tries_two', "GIVE_UP_TRIES: 3,", "GIVE_UP_TRIES: 2,"),
 ('giveup_tool_closed', "need(w.open === true, 'the tool is still shut on the piece');", "need(true, 'the tool is still shut on the piece');"),
 ('giveup_tool_not_clear', "need(num(w.handClear) && C.HAND_CLEAR <= w.handClear, 'the tool has not backed off the piece');", "need(true, 'the tool has not backed off the piece');"),
 ('giveup_piece_moved', "need(num(w.moved) && C.SLIP_TOL >= w.moved, 'the piece was moved by the tries", "need(true, 'the piece was moved by the tries"),
 ('giveup_no_reason', "need(typeof w.why === 'string' && w.why.length > 0,", "need(true,"),
 ('giveup_time_backwards', "need(num(t) && g.since - 1e-9 <= t, 'time must not run backwards');", "need(true, 'time must not run backwards');"),
 ('giveup_robot_not_freed', "g.since = t; r.grip = null; p.res = null; (p.barred", "g.since = t; p.res = null; (p.barred"),
 ('giveup_piece_not_freed', "g.since = t; r.grip = null; p.res = null; (p.barred", "g.since = t; r.grip = null; (p.barred"),
 ('giveup_not_barred', "(p.barred = p.barred || []).push({ robot: r.id, tool: g.tool, grip: gid });", "p.barred = p.barred || [];"),
 ('giveup_bar_ignored', "need(!(p.barred || []).some(b => b.robot === r.id && b.tool === pl.tool),", "need(true,"),
 ('giveup_bars_everyone', "need(!(p.barred || []).some(b => b.robot === r.id && b.tool === pl.tool),", "need(!(p.barred || []).length,"),
 ('giveup_not_logged', "say(L, 'phase', r.id, p.id, 'gaveup', cause, t, { grip: gid });", ""),
 ('giveup_takes_piece', "g.w.gaveup = JSON.parse(JSON.stringify(w)); g.phase = 'gaveup';", "g.w.gaveup = JSON.parse(JSON.stringify(w)); p.place = 'tool:' + r.id; g.phase = 'gaveup';"),
 ('giveup_count_dropped', "gaveUp: Object.values(L.grips).filter(g => g.phase === 'gaveup').length,", "gaveUp: 0,"),
 ('audit_bar_unchecked', "if (!g || g.phase !== 'gaveup' || g.robot !== b.robot || g.tool !== b.tool || g.piece !== p.id) bad(p.id + ' is barred", "if (false) bad(p.id + ' is barred"),
 ('audit_gaveup_unbarred_ok', "if (g.phase === 'gaveup' && !(L.pieces[g.piece].barred || []).some(b => b.grip === g.id)) bad(", "if (false) bad("),
 # ---- leave (4 December): a grip ended before the tool was out, nobody barred ----
 ('leave_after_unfold', "need(g.phase === 'approach', 'a grip in phase ' + g.phase + ' cannot be left: the tool is out or the grip is over');", ''),
 ('leave_without_reason', "need(typeof why === 'string' && why.length > 0, 'leaving a piece needs a reason');", ''),
 ('leave_keeps_the_piece', "g.w.left = { why }; g.phase = 'left'; g.since = t; r.grip = null; p.res = null;", "g.w.left = { why }; g.phase = 'left'; g.since = t; r.grip = null;"),
 ('leave_keeps_the_robot', "g.w.left = { why }; g.phase = 'left'; g.since = t; r.grip = null; p.res = null;", "g.w.left = { why }; g.phase = 'left'; g.since = t; p.res = null;"),
 ('leave_not_logged', "say(L, 'phase', r.id, p.id, 'left', cause, t, { grip: gid });", ''),
 ('leave_time_backwards', "need(num(t) && g.since - 1e-9 <= t, 'time must not run backwards when a piece is left');\n  need(g.phase === 'approach',", "need(g.phase === 'approach',"),
]

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='gripmut_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'grip'), ignore=shutil.ignore_patterns('mutants.py', '__pycache__', '*.md', 'clips'))
        f = os.path.join(d, 'grip', 'grip_model.js')
        s = open(f).read()
        if s.count(old) != 1:
            return (name, 'BADMUTANT', 'old text occurs %d times' % s.count(old))
        open(f, 'w').write(s.replace(old, new))
        try:
            p = subprocess.run(['node', os.path.join('tests', 'test_grip.js')], cwd=os.path.join(d, 'grip'), capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired:
            return (name, 'CAUGHT', 'FAIL: (timeout: the run never finished)')
        fails = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('FAIL:')]
        if p.returncode != 0 and fails:
            return (name, 'CAUGHT', fails[0][:110])
        return (name, 'SURVIVED', 'exit %d' % p.returncode)
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    only = sys.argv[1:]
    todo = [m for m in M if not only or m[0] in only]
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_grip.js')], capture_output=True, text=True, timeout=120)
    if base.returncode != 0:
        print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        for name, res, why in ex.map(run_one, todo):
            if res != 'CAUGHT' or '-v' in sys.argv: print('%-34s %-9s %s' % (name, res, why))
            if res == 'CAUGHT': caught += 1
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)))
    sys.exit(0 if caught == len(todo) else 1)

if __name__ == '__main__':
    main()
