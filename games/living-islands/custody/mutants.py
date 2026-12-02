#!/usr/bin/env python3
"""Mutant check for custody.js. Copies custody.js and tests to a temp dir, applies one deliberate
break at a time, and demands a plain 'FAIL:' line from the locked tests. Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['test_custody.js', 'test_custody_trace.js']

M = [
 ('dup_item_allowed', "if (items.has(a.id)) fail('addItem: duplicate item id ' + a.id);", ""),
 ('cause_not_required', "function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }", "function needCause(c, label) {}"),
 ('witness_false_passes', "if (w[k] !== true) fail(", "if (w[k] === undefined) fail("),
 ('witness_truthy_passes', "if (w[k] !== true) fail(", "if (!w[k]) fail("),
 ('lift_battery_floor_low', "const BATTERY_LIFT = 0.2;", "const BATTERY_LIFT = 0.1;"),
 ('lift_battery_ignored', "needBattery(w, BATTERY_LIFT, label);", ""),
 ('travel_battery_ignored', "if (!j.toolLocked) fail(label + ': cannot carry without a locked tool');\n          needBattery(w, BATTERY_MOVE, label);", "if (!j.toolLocked) fail(label + ': cannot carry without a locked tool');"),
 ('approach_battery_ignored', "if (a.phase === 'approach') needBattery(w, BATTERY_MOVE, label);", ""),
 ('anchor_tolerance_loose', "const ANCHOR_TOL = 0.05;", "const ANCHOR_TOL = 0.5;"),
 ('anchor_distance_unchecked', "if (w.anchorDistance > ANCHOR_TOL) fail(", "if (false) fail("),
 ('anchor_unknown_passes', "if (!isNum(w.anchorDistance)) fail(label + ': witness anchorDistance is missing or unknown');", ""),
 ('phase_order_unchecked', "if (PHASES[PHASES.indexOf(j.phase) + 1] !== a.phase) fail(", "if (false) fail("),
 ('engage_does_not_lock', "if (a.phase === 'engage') j.toolLocked = true;", ""),
 ('lift_does_not_move_item', "if (a.phase === 'transfer') it.place = 'gripper:' + j.robotId;", ""),
 ('release_does_not_move_item', "if (a.phase === 'release') { it.place = j.dest; res.delete(j.id); }", "if (a.phase === 'release') { res.delete(j.id); }"),
 ('release_keeps_reservation', "if (a.phase === 'release') { it.place = j.dest; res.delete(j.id); }", "if (a.phase === 'release') { it.place = j.dest; }"),
 ('release_onto_occupied_ok', "if (a.phase === 'release' && occupied(j.dest)) fail(label + ': destination is already occupied');", ""),
 ('release_needs_no_completion_id', "if (a.phase === 'release' && a.completionId === undefined) fail('advance: release needs a completion id');", ""),
 ('release_witness_no_support', "release: ['destSupport', 'stableTarget', 'jawsOpen'],", "release: ['stableTarget', 'jawsOpen'],"),
 ('lower_witness_no_support', "lower: ['destSupport', 'stableTarget'],", "lower: ['stableTarget'],"),
 ('engage_witness_no_contact', "engage: ['gripContact', 'toolLocked', 'supportedLoadInPlace'],", "engage: ['toolLocked', 'supportedLoadInPlace'],"),
 ('engage_witness_no_lock', "engage: ['gripContact', 'toolLocked', 'supportedLoadInPlace'],", "engage: ['gripContact', 'supportedLoadInPlace'],"),
 ('travel_witness_no_swept', "travel: ['cargoAttached', 'sweptClear', 'terrainOk'],", "travel: ['cargoAttached', 'terrainOk'],"),
 ('approach_witness_no_route', "approach: ['routeClear', 'groundOk'],", "approach: ['groundOk'],"),
 ('edge_witness_weak', "'water>tender': ['itemSupportedOnDeck', 'tenderStable'],", "'water>tender': ['itemSupportedOnDeck'],"),
 ('edge_water_to_dock_allowed', "'tender>dock': ['tenderAtDock', 'itemSupportedOnDock'],", "'tender>dock': ['tenderAtDock', 'itemSupportedOnDock'], 'water>dock': ['tenderAtDock', 'itemSupportedOnDock'],"),
 ('transfer_changes_before_witness', "need(a.witness, EDGES[edge], 'transfer ' + edge);\n        const from = it.place; it.place = a.to;", "const from = it.place; it.place = a.to;\n        need(a.witness, EDGES[edge], 'transfer ' + edge);"),
 ('advance_locks_before_witness', "need(w, PHASE_WITNESS[a.phase], label);", "if (a.phase === 'engage') j.toolLocked = true;\n        need(w, PHASE_WITNESS[a.phase], label);"),
 ('advance_logs_before_checks', "const j = jobs.get(a.jobId); if (!j) fail('advance: unknown job');", "const j = jobs.get(a.jobId); if (!j) fail('advance: unknown job'); note('phase', { cause: 'early' });"),
 ('wrong_tool_accepted', "if (TOOLS_FOR[it.kind].indexOf(r.tool) < 0) fail(", "if (false) fail("),
 ('magnet_may_carry_plank', "plank: ['jaw', 'grapple', 'saddle', 'fork'],", "plank: ['jaw', 'grapple', 'saddle', 'fork', 'magnet'],"),
 ('wrong_material_accepted', "if (socketKind(dq.build, dq.socket) !== it.kind) fail('createJob: wrong material", "if (false) fail('createJob: wrong material"),
 ('capacity_ignored', "if (it.mass > r.capacity) fail(", "if (false) fail("),
 ('capacity_off_by_one', "if (it.mass > r.capacity) fail(", "if (it.mass >= r.capacity) fail("),
 ('two_jobs_one_item', "if (reservedItem(a.itemId)) fail(", "if (false) fail("),
 ('two_jobs_one_destination', "if (Array.from(res.values()).some((x) => x.dest === a.dest) || occupied(a.dest)) fail(", "if (occupied(a.dest)) fail("),
 ('robot_takes_two_jobs', "if (activeJobOf(a.robotId)) fail('createJob: robot already has a job');", ""),
 ('reserve_is_possession', "jobs.set(job.id, job);", "jobs.set(job.id, job); it.place = 'gripper:' + r.id;"),
 ('reserve_item_not_in_bay', "if (it.place !== 'yard_bay') fail('createJob: item is at '", "if (false) fail('createJob: item is at '"),
 ('swap_while_loaded', "if (Array.from(items.values()).some((it) => it.place === 'gripper:' + a.robotId)) fail('swapTool: the robot is loaded; unload or park first');", ""),
 ('swap_while_reserved', "if (activeJobOf(a.robotId)) fail('swapTool: the robot has an active job; finish or cancel it first');", ""),
 ('abort_needs_no_support', "if (!w || w.stableSupport !== true) fail(", "if (!w) fail("),
 ('abort_to_any_place', "if (!q || !(w.place === 'yard_bay' || w.place === 'dock' || w.place === j.dest)) fail(", "if (!q) fail("),
 ('abort_keeps_reservation', "it.place = to; res.delete(j.id); j.status = 'aborted';", "it.place = to; j.status = 'aborted';"),
 ('abort_onto_occupied_site', "if (q.t === 'site' && occupied(w.place)) fail('abortJob: that support is taken');", ""),
 ('add_onto_occupied_site', "if (occupied(a.place)) fail('addItem: place is taken');", ""),
 ('replay_not_detected_advance', "if (replay(a.completionId, 'advance:' + a.phase, j.id)) return { ok: true, replayed: true };", ""),
 ('completion_not_recorded', "if (a.completionId !== undefined) done.set(a.completionId, { id: a.completionId, op: 'advance:' + a.phase, ref: j.id });", ""),
 ('completion_id_reuse_allowed', "if (c.op !== op || c.ref !== ref) fail(", "if (false) fail("),
 ('replay_not_detected_transfer', "if (replay(a.completionId, 'transfer:' + a.to, it.id)) return { ok: true, replayed: true };", ""),
 ('replay_not_detected_install', "if (replay(a.completionId, 'install', it.id)) return { ok: true, replayed: true };", ""),
 ('install_without_witness', "need(a.witness, ['fastened', 'poseOk', 'orientationOk', 'supported'], 'install');", ""),
 ('install_from_anywhere', "if (q.t !== 'site') fail('install: item is not at a build site');", ""),
 ('stage_advances_with_nothing', "if (!o || o.kind !== b.stages[b.stage].sockets[sock]) fail('advanceStage:", "if (false) fail('advanceStage:"),
 ('stage_counts_resting_as_installed', "const o = Array.from(items.values()).find((x) => x.place === 'installed:' + b.id + ':' + sock);", "const o = Array.from(items.values()).find((x) => x.place === 'site:' + b.id + ':' + sock);"),
 ('snapshot_drops_reservations', "reservations: api.reservations(),", "reservations: [],"),
 ('snapshot_drops_completions', "completions: Array.from(done.values()).sort(byId).map(cp), log: logArr.map(cp)", "completions: [], log: logArr.map(cp)"),
 ('snapshot_drops_jobs', "jobs: api.jobs(), reservations", "jobs: [], reservations"),
 ('restore_forgets_log', "logArr.push(cp(e));\n    });", "});"),
 ('restore_allows_log_gap', "e.n !== i + 1 ||", ""),
 ('log_numbers_start_at_zero', "n: logArr.length + 1, type", "n: logArr.length, type"),
 ('restore_allows_duplicate_ids', "if (!it || !isId(it.id) || items.has(it.id)) fail('bad or duplicate item id');", "if (!it || !isId(it.id)) fail('bad or duplicate item id');"),
 ('restore_allows_shared_place', "if (slot.has(key)) fail('two items share one place: ' + it.place);", ""),
 ('restore_allows_view_fields', "if (Object.keys(it).sort().join() !== 'id,kind,mass,place') fail(", "if (false) fail("),
 ('restore_allows_orphan_reservation', "if (!!r !== reserved) fail(", "if (false) fail("),
 ('restore_allows_wrong_build_stage', "if (!o || o.place !== 'installed:' + b.id + ':' + sock) fail('build ' + b.id", "if (false) fail('build ' + b.id"),
 ('restore_allows_unlocked_carry', "if (j.toolLocked !== (pi >= PHASES.indexOf('engage'))) fail(", "if (false) fail("),
 ('view_data_leaks_into_log', "note('phase', { job: j.id, item: it.id, robot: j.robotId, phase: a.phase, from, to: it.place, cause: a.cause });", "note('phase', { job: j.id, item: it.id, robot: j.robotId, phase: a.phase, from, to: it.place, cause: a.cause, lod: a.lod });"),
 ('stock_counts_dock_too', "if (it.place === 'yard_bay' && has(map, it.kind))", "if ((it.place === 'yard_bay' || it.place === 'dock') && has(map, it.kind))"),
 ('stock_counts_gripper_too', "if (it.place === 'yard_bay' && has(map, it.kind))", "if ((it.place === 'yard_bay' || it.place.indexOf('gripper') === 0) && has(map, it.kind))"),
 ('stock_misses_glass', "glass: 'glass', metal: 'metal' };", "metal: 'metal' };"),
 ('returned_items_alias_ledger', "items: () => Array.from(items.values()).sort(byId).map(cp),", "items: () => Array.from(items.values()).sort(byId),"),
 ('witness_gets_modified', "label = 'advance ' + a.phase, w = a.witness;", "label = 'advance ' + a.phase, w = a.witness; if (w) w.used = true;"),
 ('build_stages_alias_input', "stages: cp(a.stages), stage: 0", "stages: a.stages, stage: 0"),
 ('ids_may_contain_colons', "const ID = /^[A-Za-z0-9_-]+$/;", "const ID = /^.+$/;"),
 ('zero_mass_allowed', "if (!isNum(a.mass) || a.mass <= 0) fail('addItem", "if (!isNum(a.mass) || a.mass < 0) fail('addItem"),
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
    src = open(os.path.join(HERE, 'custody.js')).read()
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
            open(os.path.join(d, 'custody.js'), 'w').write(src.replace(old, new, 1))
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
