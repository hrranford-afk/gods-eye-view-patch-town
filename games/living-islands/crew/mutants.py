#!/usr/bin/env python3
"""Mutant check for crew_model.js. Copies crew/ and team/ to a temp dir, applies one deliberate break at a time to crew_model.js,
and demands a plain 'FAIL:' line from the locked test (tests/test_crew.js). Every mutant must be caught.
Run: python3 mutants.py   (takes about two minutes; four at a time)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
TEAM = os.path.join(HERE, '..', 'team')

# (name, old text (must occur exactly once), new text)
M = [
 # ---- stock is the pieces on heaps, no more, no less ----
 ('stock_not_counted', "p.place = 'heap:' + k + ':' + slotN; h.n++; h.pend--; J.stock[k]++;", "p.place = 'heap:' + k + ':' + slotN; h.n++; h.pend--;"),
 ('stock_counted_twice', "h.pend--; J.stock[k]++;", "h.pend--; J.stock[k] += 2;"),
 ('stock_counted_at_pick', "say(J, 'pick', r.id, p.id, r.id + ' lifts '", "J.stock[p.kind]++; say(J, 'pick', r.id, p.id, r.id + ' lifts '"),
 ('stock_wrong_kind', "h.pend--; J.stock[k]++;", "h.pend--; J.stock[k === 'glass' ? 'rope' : k]++;"),
 ('heap_count_not_bumped', "p.place = 'heap:' + k + ':' + slotN; h.n++;", "p.place = 'heap:' + k + ':' + slotN;"),
 ('heap_slot_fixed', "const h = J.heaps[k], slotN = reserved;", "const h = J.heaps[k], slotN = 0;"),
 ('heap_slot_from_count', "const h = J.heaps[k], slotN = reserved;", "const h = J.heaps[k], slotN = h.n;"),
 ('reserve_slot_from_count', "function reserveHeapSlot(J, k, rid) { const slot = freeHeapSlot(J, k);", "function reserveHeapSlot(J, k, rid) { const slot = J.heaps[k].n + J.heaps[k].pend;"),
 ('reserve_blind_to_robots', "for (const r of J.robots) if (r.slot && r.slot.heap === k && r.slot.n !== undefined) t.add(r.slot.n);", ""),
 ('reserve_blind_to_pieces', "for (const p of J.pieces) if (p.place.indexOf(pre) === 0) t.add(+p.place.split(':')[2]);", ""),
 ('edge_slot_not_marked_bad', "if (hb.bad.indexOf(r.slot.n) < 0) hb.bad.push(r.slot.n);", ""),
 ('bad_slot_still_offered', "while (t.has(slot) || bad.indexOf(slot) >= 0) slot++; if (slot >= C.HEAP_MAX)", "while (t.has(slot)) slot++; if (slot >= C.HEAP_MAX)"),
 ('edge_back_when_not_dropping', "if (!r || r.state !== 'drop' || !r.piece || r.placed || !J.toolSets || r.slot === null", "if (!r || !r.piece || r.placed || !J.toolSets || r.slot === null"),
 ('free_slot_not_lowest', "let slot = 0; while (t.has(slot) || bad.indexOf(slot) >= 0) slot++;", "let slot = t.size; while (t.has(slot) || bad.indexOf(slot) >= 0) slot++;"),
 ('team_slot_not_reserved', "for (const T of J.teams) if (!T.done && k === 'planks' && T.slot !== undefined) t.add(T.slot);", ""),
 ('piece_set_on_wrong_heap', "else placeOnHeap(J, r, p, r.slot.heap, r.slot.n);", "else placeOnHeap(J, r, p, 'planks', r.slot.n);"),
 # ---- reservations: no two robots take one piece ----
 ('piece_reservation_ignored_hauler', "const lying = J.pieces.filter(p => p.place === 'shore' && !p.res && !p.long && ready(J, p) && !barred(J, p, r));", "const lying = J.pieces.filter(p => p.place === 'shore' && !p.long && ready(J, p) && !barred(J, p, r));"),
 ('claim_does_not_reserve', "if (p.res) fail('piece ' + p.id + ' is already taken by ' + p.res); p.res = r.id; r.piece = p.id;", "r.piece = p.id;"),
 ('intake_slot_not_reserved', "function freeIntake(J) { return J.intake.find(s => !s.piece && !s.res) || null; }", "function freeIntake(J) { return J.intake.find(s => !s.piece) || null; }"),
 ('piece_reservation_kept', 'p.res = null; r.piece = null; r.slot = null; r.trips++; r.placed = true;', 'r.piece = null; r.slot = null; r.trips++; r.placed = true;'),
 ('sorter_takes_reserved_slot', "const cand = J.intake.filter(s => s.piece && !s.res && (!pieceOf", "const cand = J.intake.filter(s => s.piece && (!pieceOf"),
 # ---- real motion: reach, speed, separation ----
 ('lift_from_afar', "STAND: 1.15,", "STAND: 3.0,"),
 ('robot_speed_doubled', "sp = r.v * (vk || 1) * dt;", "sp = r.v * (vk || 1) * dt * 2;"),
 ('robots_walk_through_each_other', "const blocker = blockerAt(J, r, nx, nz);", "const blocker = null;"),
 ('hard_floor_removed', 'if (side || dn < HARD || o.ord < r.ord || !o.moving) return o;', 'if (side || o.ord < r.ord || !o.moving) return o;'),
 ('separation_shrunk', "ARRIVE: .05, SEP: 1.5, HARD: 1.3,", "ARRIVE: .05, SEP: .6, HARD: .5,"),
 ('piece_moves_while_lying', "const tg = r.path[0], dx = tg[0] - r.x, dz = tg[1] - r.z, d = hyp(dx, dz),", "if (r.piece && r.state === 'to_pick') { const q = pieceOf(J, r.piece); q.x = r.x; q.z = r.z; }\n  const tg = r.path[0], dx = tg[0] - r.x, dz = tg[1] - r.z, d = hyp(dx, dz),"),
 ('pick_without_timer', "r.arm = 'reach'; r.timer = (r.role === 'sorter' ? C.SORT_T : 0) + C.PICK_T; r.sortingNow", "r.arm = 'reach'; r.timer = 0; r.sortingNow"),
 ('sorter_does_not_sort', "r.timer = (r.role === 'sorter' ? C.SORT_T : 0) + C.PICK_T;", "r.timer = C.PICK_T;"),
 ('piece_appears_at_pick_place', "p.place = 'hand:' + r.id; p.x = r.x; p.z = r.z; r.arm = 'carry';", "p.place = 'hand:' + r.id; p.x = r.x; p.z = r.z; r.arm = 'carry'; J.pieces.push({ id: p.id + 'c', kind: p.kind, x: p.x, z: p.z, yaw: 0, long: false, via: [], place: 'shore', res: null, lift: 0 });"),
 # ---- roles and routes ----
 ('direct_haul_always', "const hasSorter = J => J.robots.some(r => r.role === 'sorter');", "const hasSorter = J => false;"),
 ('sorter_never_assumed', "const hasSorter = J => J.robots.some(r => r.role === 'sorter');", "const hasSorter = J => true;"),
 ('hauler_takes_long_alone', "const lying = J.pieces.filter(p => p.place === 'shore' && !p.res && !p.long && ready(J, p) && !barred(J, p, r));", "const lying = J.pieces.filter(p => p.place === 'shore' && !p.res && ready(J, p) && !barred(J, p, r));"),
 # ---- team carry on the real ledger ----
 ('team_lift_not_told_to_ledger', "if (adv('lift')) { T.ledgerPhase = 'lift'; T.lifted = true;", "if (true) { T.ledgerPhase = 'lift'; T.lifted = true;"),
 ('team_speed_over_limit', "const teamV = (J, T) => Math.min(robotOf(J, T.front).v, robotOf(J, T.rear).v) * C.TEAM_V;", "const teamV = (J, T) => Math.min(robotOf(J, T.front).v, robotOf(J, T.rear).v) * 1.6;"),
 ('team_refusal_ignored', "function ledgerDo(J, T, fn, why) { if (J.t < (T.askAt || 0)) return false; try { fn(); T.refRun = 0; return true; } catch (e) {", "function ledgerDo(J, T, fn, why) { if (J.t < (T.askAt || 0)) return false; try { try { fn(); } catch (e0) { /* ignored */ } T.refRun = 0; return true; } catch (e) {"),
 ('corridor_never_measured', "function corridorOf(walkable, c0, d, n, len) {\n  let width = 3.0;", "function corridorOf(walkable, c0, d, n, len) {\n  return 3.0;\n  let width = 3.0;"),
 ('team_route_always_clear', "function routeClear(J, T) { for (const o of J.robots) {", "function routeClear(J, T) { return true; for (const o of J.robots) {"),
 ('team_alone', "if (r.charge >= C.JOIN && fit(r) && mates.length && first === r && fetchRoom(J, 'planks'))", "if (false && r.charge >= C.JOIN && fit(r) && mates.length && first === r && fetchRoom(J, 'planks'))"),
 ('team_piece_not_set_on_heap', "T.ledgerPhase = 'lower'; T.lifted = false; placeOnHeap(J, rf, p, 'planks', T.slot); p.lift = 0;", "T.ledgerPhase = 'lower'; T.lifted = false; p.lift = 0;"),
 ('team_wrong_anchor_side', "T.spot = { front: spot(rf, C.HALF), rear: spot(rr, -C.HALF) };", "T.spot = { front: spot(rf, C.HALF), rear: spot(rr, C.HALF * .2) };"),
 ('team_carry_not_stepped', "if (ledgerDo(J, T, () => J.ledger.step({", "if (((a, b, c) => true)(J, T, () => J.ledger.step({"),
 # ---- battery ----
 ('low_battery_ignored', '  if (r.charge < C.LOW) { lowPower(J, r); return; }', '  if (false) { lowPower(J, r); return; }'),
 ('recharge_never_ends', "if (r.charge >= C.FULL) { r.state = 'idle';", "if (r.charge >= 9) { r.state = 'idle';"),
 # ---- the end, the line, the audit ----
 ('done_too_early', "if (!J.done && J.pieces.every(p => p.place.indexOf('heap:') === 0 ||", "if (!J.done && J.pieces.some(p => p.place.indexOf('heap:') === 0 ||"),
 ('progress_line_changed', "return 'Cleared ' + p.cleared + ' of ' + p.total + (p.finished", "return 'Done ' + p.cleared + ' of ' + p.total + (p.finished"),
 ('progress_counts_carried', "return { cleared: c.heap + c.used, used: c.used,", "return { cleared: c.heap + c.used + c.hand, used: c.used,"),
 ('audit_stock_check_removed', "if (J.stock[k] !== c.byHeap[k]) fail('stock of '", "if (false) fail('stock of '"),
 ('audit_separation_removed', 'const d = dist(a, b); if (d < hardOf(J, a, b) - 1e-6) fail(', 'const d = dist(a, b); if (false) fail('),
 ('audit_ledger_agreement_removed', "if (l.place !== want) fail('team ledger has '", "if (false) fail('team ledger has '"),
 # ---- FINDING 2: real routes, every step checked, a piece with no way stays ----
 ('step_not_checked', "if (!stepOk(J, r, nx, nz)) {", "if (false) {"),
 ('route_is_a_straight_line', "if (clearWay(J, ax, az, bx, bz)) return [[bx, bz]];", "if (true) return [[bx, bz]];"),
 ('straight_line_never_tested', "for (let i = 1; i <= n; i++) if (!J.walkable(ax +", "for (let i = 1; i <= 0; i++) if (!J.walkable(ax +"),
 ('route_cuts_corners', "if (di && dj && (!ok(j * W + ni) || !ok(nj * W + i))) continue;", ""),
 ('route_cells_all_legal', "okc[k] = J.walkable(cx(k % W), cz((k / W) | 0)) ? 1 : 2;", "okc[k] = 1;"),
 ('piece_with_no_way_taken', "if (!way) { markUnreach(J, p0, 'there is no dry, open way to it'); r.why = 'no way to a piece: it stays on the shore'; return; }", "if (!way) { r.path = [[p0.x, p0.z]]; }"),
 ('cannot_reach_not_counted', "if (pl === 'shore' && p.unreach && !p.res) c.cannot++;", ""),
 ('unreachable_never_retried', "(!p.unreach || J.t >= p.retryAt || (", "(!p.unreach || ("),
 ('set_back_loses_the_piece', "p.place = 'shore'; p.x = x; p.z = z; if (num(yaw)) p.yaw = yaw;", "p.x = x; p.z = z; if (num(yaw)) p.yaw = yaw;"),
 ('set_back_keeps_the_slot', "const p = pieceOf(J, r.piece); freeSlot(J, r, true);", "const p = pieceOf(J, r.piece); r.slot = null;"),
 ('cut_way_ignored_when_carrying', "else if (r.cut) setBack(J, r, 'the way to the sorting yard is cut');", "else if (r.cut) { r.cut = false; r.x = r.path[0][0]; r.z = r.path[0][1]; }"),
 # ---- FINDING 3: a blocked beam way: measured before the team forms; bounded refusals; safe set-down; robots freed ----
 ('team_forms_on_a_blocked_way', "if (wide < need) { markUnreach(J, p, wide > 0", "if (false) { markUnreach(J, p, wide > 0"),
 ('team_never_gives_up', "if ((T.refRun || 0) >= C.TEAM_REFUSE_MAX) teamStop(", "if (false) teamStop("),
 ('refusal_limit_huge', "TEAM_REFUSE_MAX: 6,", "TEAM_REFUSE_MAX: 60000,"),
 ('beam_dropped_without_the_ledger', "if (ledgerDo(J, T, () => L.abortJob({ jobId: T.id, siteId: site,", "if (((a, b, c) => true)(J, T, () => L.abortJob({ jobId: T.id, siteId: site,"),
 ('stopped_team_keeps_its_robots', "r.state = 'idle'; r.team = null; r.piece = null; r.arm = 'rest'; r.at = { via: [] }; r.path = []; r.cut = false; r.moving = false; r.working = false; r.idle = 0; r.why = 'ready'; }\n  say(J, 'team_end'", "r.arm = 'rest'; }\n  say(J, 'team_end'"),
 ('set_down_beam_jumps_back_to_its_start', "p.place = 'shore'; p.site = site; p.yaw = Math.atan2(T.d.x, T.d.z); endTeam(J, T, T.stopWhy);", "p.place = 'shore'; p.site = site; p.x = T.c0.x; p.z = T.c0.z; endTeam(J, T, T.stopWhy);"),
 ('set_down_skips_the_lowering', "T.phase = 'setdown'; T.timer = C.LOWER_T * Math.max(.2, p.lift);", "T.phase = 'setdown'; T.timer = 0; p.lift = 0;"),
 ('plan_measure_differs_from_carry', 'const d = unit(from.x, from.z, to.x, to.z); return corridorOf(', 'const d = unit(from.x, from.z, to.x, to.z); return 3 + 0 * corridorOf('),
 ('stopped_beam_never_retried', "say(J, 'team_end', T.front, p.id, 'the team lets ' + p.id + ' be for now: ' + why + ' (it lies on the ground, nothing is lost)'); markUnreach(J, p, why);", "say(J, 'team_end', T.front, p.id, 'the team lets ' + p.id + ' be for now: ' + why + ' (it lies on the ground, nothing is lost)'); markUnreach(J, p, why); p.retryAt = 1e12; p.sig = undefined;"),
 # ---- FINDING 4: the shelter rule ----
 ('shelter_ignored_when_idle', "if (J.paused || r.leave) { sendHome(J, r, r.leave ? 'leave' : 'shelter'); return; }", "if (r.leave) { sendHome(J, r, r.leave ? 'leave' : 'shelter'); return; }"),
 ('shelter_keeps_fetching_claimed_pieces', "if (J.paused || r.leave) { unclaim(J, r, null); break; }", "if (false) { unclaim(J, r, null); break; }"),
 ('shelter_drops_a_lifted_beam', "else if ((J.paused || rf.leave || rr.leave) && p.place !== 'team:' + T.id) teamStop(", "else if ((J.paused || rf.leave || rr.leave)) teamStop("),
 ('shelter_leaves_team_walking', "else if ((J.paused || rf.leave || rr.leave) && p.place !== 'team:' + T.id) teamStop(", "else if (false) teamStop("),
 ('shelter_never_ends', "if (r.homeWhy === 'shelter' && !J.paused && !r.leave && !(J.external && r.parked)) {", "if (false) {"),
 ('rejoin_while_sheltering', "if (J.paused || r.leave || r.dead) return false;   /* no robot is put to work", "if (r.leave || r.dead) return false;   /* no robot is put to work"),
 ('home_is_where_it_stands', "r.state = 'home'; r.homeWhy = why; r.parked = !r.bay || atBay(r);", "r.state = 'home'; r.homeWhy = why; r.parked = true;"),
 # ---- FINDING 7: the battery of a team ----
 ('team_battery_not_watched', "else if (Math.min(rf.charge, rr.charge) < C.TEAM_LOW) teamStop(J, T, 'a battery is low');", "else if (false) teamStop(J, T, 'a battery is low');"),
 ('team_forms_on_a_low_battery', "fit = q => q.charge >= C.JOIN && q.charge - teamNeed(J, q, beam) >= C.TEAM_LOW + .03,", "fit = q => q.charge >= C.JOIN,"),
 ('no_charge_before_the_beam', "if (r.charge < C.FULL - .05 && (r.bay || J.external)) { goHome(J, r); r.why = 'charging before the long timber'; return; }", ""),
 # ---- FINDING 8: fewer than two haulers ----
 ('sorter_never_helps', "function sorterHelps(J, q) { return q.role === 'sorter' &&", "function sorterHelps(J, q) { return false &&"),
 ('one_robot_not_told_why', "if (crewN < 2) { for (const p of longs) markUnreach(", "if (false) { for (const p of longs) markUnreach("),
 # ---- FINDING 9: late joiners, called away ----
 ('joiner_not_a_carrier', "if (J.ledger) J.ledger.registerCarrier({ carrierId: q.id, tool: 'saddle', capacity: 5, maxSpeed: q.v, cause: q.id + ' joins the crew' });", ""),
 ('called_away_ignored', "if (!r) return false; on = on !== false; if (on && !r.leave)", "if (!r) return false; on = false; if (on && !r.leave)"),
 # ---- the game's mode (external) ----
 ('external_low_robot_starts_at_once', "if (J.external && q.bay && q.charge < C.JOIN) {", "if (false) {"),
 ('rejoin_from_any_state', "if (!r || (r.state !== 'recharge' && r.state !== 'home')) return false;", "if (!r) return false;"),
 ('external_recharge_never_parks', 'cutWait(J, r); if (!r.path.length) { r.at = { via: [], bay: true }; r.parked = true; r.moving = false; } } else { r.moving = false; r.parked = true; } break; }', 'cutWait(J, r); if (!r.path.length) { r.at = { via: [], bay: true }; r.moving = false; } } else { r.moving = false; } break; }'),
 # ---- idle robots, the one separation number ----
 ('walks_home_after_four_idle_seconds', "if (away && okT && r.bay && r.free && r.idle > C.PARK_AFTER) {", "if (away && okT && r.bay && r.idle > C.PARK_AFTER) {"),
 ('never_steps_aside', "const sp = asideSpot(J, r); if (sp) {", "const sp = null; if (sp) {"),
 ('never_goes_home_at_the_end', "r.state = 'park'; r.path = pathHome(J, r); r.why = 'nothing left to do: back to the bay';", "r.why = 'nothing left to do: back to the bay';"),
 ('partners_walk_through_each_other', "&& !J.teams.some(T => T.id === r.team && T.phase === 'walk'))) continue;   /* partners", "&& true)) continue;   /* partners"),
 ('separation_rule_weakened', "ARRIVE: .05, SEP: 1.5, HARD: 1.3,", "ARRIVE: .05, SEP: 1.5, HARD: 1.2,"),
 # ---- FINDINGS 5 + 6: the heap stack, the game's stock, the cap ----
 ('game_stock_counted_twice', "p.credited = true; changed = true; say(J, 'stock'", "changed = true; say(J, 'stock'"),
 ('stock_counted_without_asking_the_game', 'if (!game.add(k)) break;', 'game.add(k);'),
 ('spent_stock_stays_on_the_heap', 'const e = h.stack[i]; h.stack.splice(i, 1); if (e !== 0) useUp(J, k, e); c--; changed = true;', 'c--; changed = true;'),
 ('spent_piece_not_marked_used', 'h.stack.splice(i, 1); if (e !== 0) useUp(J, k, e);', 'h.stack.splice(i, 1);'),
 ('spent_piece_leaves_from_the_bottom', 'let i = h.stack.length - 1; while (i >= 0 && !counts(h.stack[i])) i--;', 'let i = 0; while (i < h.stack.length - 1 && !counts(h.stack[i])) i++;'),
 ('new_stock_not_laid_on_the_heap', 'while (c < n) { h.stack.push(0); c++; changed = true; }', 'while (c < n) { c++; changed = true; }'),
 ('heap_piece_not_in_the_stack', 'p.lift = 0; h.stack.push(p.id); p.credited = false;', 'p.lift = 0; p.credited = false;'),
 ('cap_ignored_when_fetching', 'return h.n + h.pend < C.HEAP_MAX && onTheWay(J, k) < capOf(J, k); }', 'return h.n + h.pend < C.HEAP_MAX; }'),
 ('cap_forgets_uncounted_pieces', ': J.cap - J.seen[k] - uncounted(J, k);', ': J.cap - J.seen[k];'),
 ('cap_wait_not_told', "if (n || u) out.push('The ' + k + ' heap is full", "if (false) out.push('The ' + k + ' heap is full"),
 ('used_piece_blocks_the_end', "function checkDone(J) { if (!J.done && J.pieces.every(p => p.place.indexOf('heap:') === 0 || p.place === 'used')) {", "function checkDone(J) { if (!J.done && J.pieces.every(p => p.place.indexOf('heap:') === 0)) {"),
 ('audit_stack_check_removed', '|| ids.length !== on.length || on.some(id => ids.indexOf(id) < 0)) fail(', '|| false) fail('),
 ('audit_counted_off_heap_allowed', "if (p.credited && p.place !== 'used' && p.place.indexOf('heap:') !== 0) fail(", 'if (false) fail('),
 ('trapped_behind_a_thin_strip', "if (!stepOk(J, r, nx, nz)) for (const f of [.5, .25]) {", "if (false) for (const f of [.5, .25]) {"),
 ('route_first_leg_unchecked', "if (ok(k) && clearWay(J, px, pz, cx(i), cz(j)) && clearWay(J, cx(i), cz(j), px, pz)) o.push(k);", "if (ok(k)) o.push(k);"),
 # ---- the grip layer: state back, setDown, backDone, letLie ----
 ('tool_set_down_written_at_once', "if (J.toolSets) { if (r.state !== 'back') {", "if (false) { if (r.state !== 'back') {"),
 ('set_down_at_the_robot_not_the_tool', "setBackNow(J, r, r.backWhy || 'no way on', x, z, yaw); return true; }", "setBackNow(J, r, r.backWhy || 'no way on', r.x, r.z, yaw); return true; }"),
 ('set_down_ignores_the_yaw', "setBackNow(J, r, r.backWhy || 'no way on', x, z, yaw); return true; }", "setBackNow(J, r, r.backWhy || 'no way on', x, z, null); return true; }"),
 ('set_down_from_any_state', "function setDown(J, rid, x, z, yaw) { const r = robotOf(J, rid); if (!r || r.state !== 'back' || !r.piece", "function setDown(J, rid, x, z, yaw) { const r = robotOf(J, rid); if (!r || !r.piece"),
 ('set_down_without_a_place', "|| !num(x) || !num(z)) return false; setBackNow(", "|| false) return false; setBackNow("),
 ('set_down_frees_the_robot', "setBackNow(J, r, r.backWhy || 'no way on', x, z, yaw); return true; }", "setBackNow(J, r, r.backWhy || 'no way on', x, z, yaw); r.state = 'idle'; return true; }"),
 ('back_done_with_the_piece_still_held', "if (!r || r.state !== 'back' || r.piece) return false; r.state = 'idle';", "if (!r || r.state !== 'back') return false; r.state = 'idle';"),
 ('back_done_from_any_state', "function backDone(J, rid) { const r = robotOf(J, rid); if (!r || r.state !== 'back' || r.piece) return false;", "function backDone(J, rid) { const r = robotOf(J, rid); if (!r || r.piece) return false;"),
 ('back_done_never_frees', "r.state = 'idle'; r.why = 'ready'; r.backWhy = null; return true; }", "r.why = 'ready'; r.backWhy = null; return true; }"),
 ('back_forgets_why', "r.state = 'back'; r.backT = 0; r.backWhy = why;", "r.state = 'back'; r.backT = 0;"),
 ('let_lie_from_any_state', "function letLie(J, rid, why) { const r = robotOf(J, rid); if (!r || r.state !== 'pick' || !r.piece)", "function letLie(J, rid, why) { const r = robotOf(J, rid); if (!r || !r.piece)"),
 ('let_lie_does_not_bar', "(p.bar = p.bar || {})[rid] = 1; unclaim(J, r, null);", "unclaim(J, r, null);"),
 ('let_lie_bars_every_robot', "(p.bar = p.bar || {})[rid] = 1; unclaim(J, r, null);", "J.robots.forEach(q => { (p.bar = p.bar || {})[q.id] = 1; }); unclaim(J, r, null);"),
 ('let_lie_keeps_the_claim', "(p.bar = p.bar || {})[rid] = 1; unclaim(J, r, null);", "(p.bar = p.bar || {})[rid] = 1;"),
 ('let_lie_marks_it_unreachable', "(p.bar = p.bar || {})[rid] = 1; unclaim(J, r, null);", "(p.bar = p.bar || {})[rid] = 1; unclaim(J, r, why);"),
 ('barred_robot_sent_again', '&& ready(J, p) && !barred(J, p, r));', '&& ready(J, p));'),
 ('barred_robot_waits_for_the_piece', '|| !fetchRoom(J, p.kind) || barred(J, p, r))));', '|| !fetchRoom(J, p.kind))));'),
 # ---- a dead robot, the yaw of a set-down, letLie's place guard ----
 ('dead_robot_still_moves', "if (r.dead && !r.piece && r.state !== 'team' && r.state !== 'back') { r.moving = false; r.arm = 'rest'; return; }", "if (false) { r.moving = false; r.arm = 'rest'; return; }"),
 ('dead_robot_rejoins', "if (J.paused || r.leave || r.dead) return false;", "if (J.paused || r.leave) return false;"),
 ('dead_mark_not_stored', "r.dead = on; return true; }", "return true; }"),
 ('set_down_yaw_written_even_when_not_a_number', "if (num(yaw)) p.yaw = yaw;", "p.yaw = yaw;"),
 ('let_lie_without_the_place_guard', "const p = pieceOf(J, r.piece); if (p.place !== 'shore') return false; (p.bar", "const p = pieceOf(J, r.piece); (p.bar"),
 # ---- FINDING 1: save and load; the audit's own count of the pieces placed ----
 ('audit_id_check_removed', "if (now[i] !== J.ids[i]) fail('piece '", "if (false) fail('piece '"),
 ('audit_made_vs_ids_removed', "if (!Array.isArray(J.ids) || J.made !== J.ids.length) fail(", "if (false) fail("),
 ('snapshot_drops_a_piece', "o.log = o.log.slice(-200); o.version = 1;", "o.log = o.log.slice(-200); o.version = 1; if (o.pieces.length > 3) { o.pieces.pop(); o.ids.pop(); o.made--; }"),
 ('snapshot_puts_pieces_back_on_shore', "o.log = o.log.slice(-200); o.version = 1;", "o.log = o.log.slice(-200); o.version = 1; if (!o.done) o.pieces.forEach(p => { if (/^heap/.test(p.place)) { p.place = 'shore'; } }), KINDS.forEach(k => { o.stock[k] = 0; o.heaps[k].n = 0; });"),
 ('snapshot_forgets_stock', "o.log = o.log.slice(-200); o.version = 1;", "o.log = o.log.slice(-200); o.version = 1; KINDS.forEach(k => { o.stock[k] = 0; });"),
 ('restore_skips_the_audit', "try { audit(J); } catch (e) { bad(e.message.replace(/^crew: /, '')); }", "try { audit(J); } catch (e) { /* let it in */ }"),
 ('restore_ledger_made_new', "J.ledger = J.lib.restoreTeamLedger(snap.ledgerSnap);", "J.ledger = J.lib.createTeamLedger();"),
 ('restore_accepts_any_version', "if (!isO(snap) || snap.version !== 1) bad('not a crew save');", "if (!isO(snap)) bad('not a crew save');"),
 ('restore_robot_unchecked', "STATES.indexOf(r.state) < 0 ||", "false ||"),
 ('time_not_deterministic', "J.t += dt;\n  for (const r of J.robots) if (r.state !== 'team') {", "J.t += dt + Math.random() * 1e-6;\n  for (const r of J.robots) if (r.state !== 'team') {"),
 # ---- the one mover (4 December): per-kind bodies, named refusals, the one power rule, the ledger leads ----
 ('power_carry_not_set_down', "if ((r.state === 'to_pick' || (r.state === 'pick' && !r.took && (!J.toolSets || r.timer > 0))) && r.charge < C.CARRY_MIN) {", 'if (false) {'),
 ('power_drop_not_set_down', "else if ((r.state === 'to_drop' || (r.state === 'pick' && r.took) || (r.state === 'drop' && r.piece && !r.placed)) && r.charge < C.CARRY_MIN) setBack(J, r, LOW_WHY);", ''),
 ('power_sun_never_resumes', "if (MV.power(r.charge, { sunning: true }) === 'work') { r.state = 'idle';", "if (false) { r.state = 'idle';"),
 ('power_home_without_charge', 'function lowPower(J, r) { const h = homeWay(J, r); if (h && MV.canHome(r.charge, h.m, r.v, C.DRAIN_MOVE)) goHome(J, r); else toSun(J, r); }', 'function lowPower(J, r) { goHome(J, r); }'),
 ('power_trip_not_checked', 'const canTrip = (J, r, way, from, to) => r.charge >= C.FULL - .05 || r.charge - tripNeed(J, r, way, from, to) >= C.CARRY_MIN;', 'const canTrip = (J, r, way, from, to) => true;'),
 ('body_kind_ignored', "const k = r.kind || ''; J.wk = J.wk || {}; J.walkable = J.wk[k] || (J.wk[k] = (x, z) => J.ground.ok(r.kind, x, z));", "const k = r.kind || ''; J.wk = J.wk || {}; J.walkable = J.wk[k] || (J.wk[k] = (x, z) => J.ground.ok(undefined, x, z));"),
 ('bodies_one_size', 'const radOf = (J, r) => { if (!J.ground) return C.HARD / 2;', 'const radOf = (J, r) => { if (true) return C.HARD / 2;'),
 ('spot_taken_by_other_ok', '(q.spot && hyp(q.spot.x - x, q.spot.z - z) < hardOf(J, r, q)) || ', ''),
 ('no_spot_not_named', "say(J, 'cannot', r.id, p0.id, r.id + ' leaves ' + p0.id + ' for now: ' + r.noSpot);", ''),
 ('way_change_not_retried', ' || (J.t >= (p.unreachAt || 0) + C.SIG_GAP && p.sig !== undefined && p.sig !== waySig(J)));', ');'),
 ('move_body_dead', "if (!r || r.dead || (r.state !== 'pick'", "if (!r || (r.state !== 'pick'"),
 ('move_body_any_state', "(r.state !== 'pick' && r.state !== 'drop' && r.state !== 'back') || !num(tx)", 'false || !num(tx)'),
 ('move_body_uncapped', 'Math.min(maxLen, .25), J.robots.filter', 'maxLen, J.robots.filter'),
 ('move_body_through_robots', 'Math.min(maxLen, .25), J.robots.filter(o => o !== r).map(o => ({ id: o.id, kind: J.ground ? o.kind : undefined, x: o.x, z: o.z })));', 'Math.min(maxLen, .25), []);'),
 ('gripped_twice', "if (!r || r.state !== 'pick' || !r.piece || r.took || !J.toolSets) return false; takeNow(J, r); return true; }", "if (!r || r.state !== 'pick' || !r.piece || !J.toolSets) return false; takeNow(J, r); return true; }"),
 ('gripped_without_tools', "if (!r || r.state !== 'pick' || !r.piece || r.took || !J.toolSets) return false; takeNow(J, r); return true; }", "if (!r || r.state !== 'pick' || !r.piece || r.took) return false; takeNow(J, r); return true; }"),
 ('released_twice', "if (!r || r.state !== 'drop' || !r.piece || r.placed || !J.toolSets) return false;\n  const s = r.role", "if (!r || r.state !== 'drop' || !r.piece || !J.toolSets) return false;\n  const s = r.role"),
 ('model_takes_on_its_own_clock', "if (!r.took && J.toolSets && !r.byHand) { r.timer = 0; r.waitT = (r.waitT || 0) + dt; if (r.waitT > C.TOOL_WAIT) { r.waitT = 0; noStand(J, r.id, 'its tool did not close on the piece in ' + C.TOOL_WAIT + ' s'); } break; }", ""),
 ('model_sets_on_its_own_clock', "if (!r.placed && J.toolSets && !r.byHand) { r.timer = 0; r.waitT = (r.waitT || 0) + dt; if (r.waitT > C.TOOL_WAIT) { r.waitT = 0; setBackNow(J, r, 'its tool did not set the piece down in ' + C.TOOL_WAIT + ' s', r.x, r.z, null); r.state = 'idle'; r.why = 'ready'; r.at = { via: [] }; } break; }", ""),
 ('pad_piece_not_held_while_tool_opens', "if (s) { s.res = r.id; r.holdSlot = s.i; }", ""),
 ('bad_marks_kept', 'p.credited = false; h.bad = [];', 'p.credited = false;'),
 ('standing_robot_not_gone_round', 'const alt = detour(J, r); if (alt) {', 'const alt = null; if (alt) {'),
 # ---- the grip layer on by default (5 December): waiting for a tool, the team through the mover, the honest end ----
 ('tool_wait_drains_in_pick', "if (!waits) r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; r.timer -= dt;", "r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true; r.timer -= dt;"),
 ('tool_wait_drains_in_drop', "if (!waits) r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true;\n      r.timer -= dt;", "r.charge = Math.max(0, r.charge - C.DRAIN_WORK * dt); r.working = true;\n      r.timer -= dt;"),
 ('tool_wait_unbounded_pick', "if (r.waitT > C.TOOL_WAIT) { r.waitT = 0; noStand(", "if (false) { r.waitT = 0; noStand("),
 ('tool_wait_unbounded_drop', "if (r.waitT > C.TOOL_WAIT) { r.waitT = 0; setBackNow(", "if (false) { r.waitT = 0; setBackNow("),
 ('back_wait_unbounded', "if (J.toolSets && r.backT > C.TOOL_WAIT) {", "if (false) {"),
 ('team_trim_not_via_mover', "no = no || teamMove(J, T, r, T.spot[key].x, T.spot[key].z); }", "r.x = T.spot[key].x; r.z = T.spot[key].z; }"),
 ('team_carry_not_via_mover', "no = no || teamMove(J, T, r, q.x, q.z);", "r.x = q.x; r.z = q.z;"),
 ('lift_wipes_refusals', "r.took = true; p.out = false;", "r.took = true; p.tries = 0; p.out = false;"),
 ('letlie_all_barred_not_out', "p.bar[q.id] === 1)) { markUnreach(J, p, why);", "p.bar[q.id] === 1) && false) { markUnreach(J, p, why);"),
 ('join_waits_for_retry', "if (p.place === 'shore' && !p.res && p.unreach) p.retryAt = 0; }", "}"),
 ('join_keeps_out', "if (p.out && !p.res) { p.out = false; p.tries = 0; } if (p.place", "if (p.place"),
 ('line_no_fix', "(J.mendHint ? ': ' + J.mendHint : '')", "''"),
 ('line_no_long_reason', "const L = J.pieces.filter(twoRobots).length", "const L = 0"),
 ('refusals_not_counted', "function countRefusal(J, p) { if (", "function countRefusal(J, p) { return; if ("),
 ('refusal_counted_every_step', "if (J.t - (p.countAt === undefined ? -1e9 : p.countAt) < C.RETRY - 1) return;", ""),
 ('end_not_checked', "  checkEnd(J);\n  return J;", "  return J;"),
 ('end_line_silent', "(p.finished && p.out ? '. ' +", "(false ? '. ' +"),
 ('out_piece_retried', "const ready = (J, p) => p.out ? J.t >= (p.outAt || 0) + C.OUT_RETRY : (", "const ready = (J, p) => ("),
 ('out_piece_never_looked_at_again', "const ready = (J, p) => p.out ? J.t >= (p.outAt || 0) + C.OUT_RETRY : (", "const ready = (J, p) => p.out ? false : ("),
]

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='crewmut_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'crew'), ignore=shutil.ignore_patterns('mutants.py', '__pycache__'))
        shutil.copytree(TEAM, os.path.join(d, 'team'), ignore=shutil.ignore_patterns('mutants.py', '__pycache__'))
        shutil.copytree(os.path.join(HERE, '..', 'mover'), os.path.join(d, 'mover'), ignore=shutil.ignore_patterns('mutants.py', '__pycache__'))   # the model asks mover/mover.js where a body may be
        f = os.path.join(d, 'crew', 'crew_model.js')
        s = open(f).read()
        if s.count(old) != 1:
            return (name, 'BADMUTANT', 'old text occurs %d times' % s.count(old))
        open(f, 'w').write(s.replace(old, new))
        try:
            p = subprocess.run(['node', os.path.join('tests', 'test_crew.js')], cwd=os.path.join(d, 'crew'), capture_output=True, text=True, timeout=600)
        except subprocess.TimeoutExpired:
            return (name, 'CAUGHT', 'FAIL: (timeout: the run never finished)')
        out = (p.stdout + p.stderr)
        fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
        if p.returncode != 0 and fails:
            return (name, 'CAUGHT', fails[0][:110])
        return (name, 'SURVIVED', 'exit %d' % p.returncode)
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    only = sys.argv[1:]
    todo = [m for m in M if not only or m[0] in only]
    # the unmutated copy must pass first
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_crew.js')], capture_output=True, text=True, timeout=600)
    if base.returncode != 0:
        print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = 0; bad = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        for name, res, why in ex.map(run_one, todo):
            print('%-36s %-9s %s' % (name, res, why))
            if res == 'CAUGHT': caught += 1
            if res == 'BADMUTANT': bad += 1
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)))
    if bad: print('ERROR: %d mutant(s) no longer match the source (BADMUTANT): fix the pattern, it is not a catch' % bad); sys.exit(3)
    sys.exit(0 if caught == len(todo) else 1)

if __name__ == '__main__':
    main()
