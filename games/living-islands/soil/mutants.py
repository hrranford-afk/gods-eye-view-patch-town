#!/usr/bin/env python3
"""Mutant check for soil.js. Copies soil.js and tests to a temp dir, applies one deliberate
break at a time, and demands a plain 'FAIL:' line from the locked tests. Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['test_soil.js', 'test_soil_trace.js']

M = [
 # --- witnesses: a physical fact must be present and exactly true
 ('witness_false_passes', "if (w[k] !== true) fail(", "if (w[k] === undefined) fail("),
 ('witness_truthy_passes', "if (w[k] !== true) fail(", "if (!w[k]) fail("),
 ('witness_gets_modified', "function need(w, keys, label) {", "function need(w, keys, label) { if (w) w.used = true;"),
 ('cause_not_required', "function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }", "function needCause(c, label) {}"),
 ('scoop_witness_no_contact', "['toolTouchesGround', 'groundExcavatable', 'withinReach']", "['groundExcavatable', 'withinReach']"),
 ('scoop_witness_no_reach', "['toolTouchesGround', 'groundExcavatable', 'withinReach']", "['toolTouchesGround', 'groundExcavatable']"),
 ('scoop_witness_no_excavatable', "['toolTouchesGround', 'groundExcavatable', 'withinReach']", "['toolTouchesGround', 'withinReach']"),
 ('tip_witness_no_visible', "['bucketOverTarget', 'targetClear', 'targetVisible'], 'tip'", "['bucketOverTarget', 'targetClear'], 'tip'"),
 ('tip_witness_not_over_target', "['bucketOverTarget', 'targetClear', 'targetVisible'], 'tip'", "['targetClear', 'targetVisible'], 'tip'"),
 ('trailer_witness_not_over_opening', "['bucketOverTrailerOpening', 'trailerOpeningClear']", "['trailerOpeningClear']"),
 ('spill_witness_no_landing', "['spillObserved', 'landsOnGround']", "['spillObserved']"),
 ('compact_witness_no_roller', "['rollerContact', 'rollerOnGround']", "['rollerOnGround']"),
 ('erode_witness_missing', "need(a.witness, ['wavesReachCells'], 'erode');", ""),
 ('rain_witness_missing', "need(a.witness, ['rainFalling'], 'rain');", ""),
 ('drain_witness_missing', "need(a.witness, ['drainagePathOpen'], 'drain');", ""),
 # --- scoop
 ('scoop_ignores_capacity', "const plan = planTake(cells[s.cell], Math.min(s.kg, room), false);", "const plan = planTake(cells[s.cell], s.kg, false);"),
 ('scoop_layers_wrong_order', "const LAYERS = ['rubble', 'topsoil', 'sand', 'clay', 'gravel'];", "const LAYERS = ['topsoil', 'rubble', 'sand', 'clay', 'gravel'];"),
 ('scoop_takes_protected_ground', "if (c.protected) fail(label + ': cell ' + i + ' is protected vegetation, ' + what);", ""),
 ('scoop_takes_bed_ground', "if (c.bed) fail(label + ': cell ' + i + ' is a bed, ' + what);", ""),
 ('scoop_same_cell_twice', "if (seen.has(s.cell)) fail('scoop: cell ' + s.cell + ' is in the sweep twice');", ""),
 ('scoop_nothing_is_fine', "if (total <= 0) fail('scoop: the sweep touches nothing excavatable (bedrock or empty ground)');", ""),
 ('scoop_leaves_surplus_water', "for (const p of plans) { applyTake(cells[p.cell], p.plan, bucket.mass); settle(p.cell); }", "for (const p of plans) { applyTake(cells[p.cell], p.plan, bucket.mass); }"),
 ('scoop_packed_before_loose', "const l = Math.min(left, looseOf(c, k));\n        left -= l;\n        let p = 0;", "const l = Math.min(left, 0);\n        left -= l;\n        let p = 0;"),
 ('scoop_bucket_gets_nothing', "applyTake(cells[p.cell], p.plan, bucket.mass); settle(p.cell); }\n        note('scoop'", "applyTake(cells[p.cell], p.plan, null); settle(p.cell); }\n        note('scoop'"),
 # --- tip, trailer, spill, spread
 ('tip_ignores_amount', "const q = checkAmount(a, have, 'tip');", "const q = have;"),
 ('tip_onto_protected', "if (c.protected) fail('tip: cell ' + t.cell + ' is protected vegetation');", ""),
 ('tip_onto_planted', "if (c.plant !== null) fail('tip: cell ' + t.cell + ' has a planted seedling');", ""),
 ('tip_rubble_becomes_topsoil', "cells[t.cell].mass[k] += m[k]; } }", "cells[t.cell].mass.topsoil += m[k]; } }"),
 ('tip_duplicates_mass', "{ bucket.mass[k] -= m[k]; cells[t.cell].mass[k] += m[k]; }", "{ cells[t.cell].mass[k] += m[k]; }"),
 ('tip_empty_bucket_ok', "if (have <= 0) fail('tip: the bucket is empty');", "if (have < 0) fail('tip: the bucket is empty');"),
 ('tip_half_applied_before_refusal', "if (have <= 0) fail('tip: the bucket is empty');", "if (have <= 0) { water.overflow += 1; fail('tip: the bucket is empty'); }"),
 ('trailer_capacity_ignored', "const q = Math.min(checkAmount(a, have, 'loadTrailer'), room);", "const q = checkAmount(a, have, 'loadTrailer');"),
 ('trailer_full_still_logs', "if (room <= 0) fail('loadTrailer: the trailer is full');", "if (room <= 0) { note('load', { kg: 0, cause: 'x' }); fail('loadTrailer: the trailer is full'); }"),
 ('unload_to_unknown_pile_kept', "if (!p) fail('unloadTrailer: there is no pile named ' + a.pile);", "if (!p) return { ok: true, moved: 0 };"),
 ('spill_vanishes', "moveFlat(src.mass, dep[a.cell], m);", "for (const k of MATERIALS) src.mass[k] -= m[k];"),
 ('spill_not_checked_against_load', "if (a.from !== 'bucket' && a.from !== 'trailer') fail('spill: spills come from the bucket or the trailer');", ""),
 ('spread_into_protected', "if (c.protected) fail('spread: cell ' + a.cell + ' is protected vegetation');", ""),
 ('spread_keeps_deposit', "c.mass[k] += m[k]; dep[a.cell][k] = 0; }", "c.mass[k] += m[k]; }"),
 ('deposit_not_in_height', "for (const k of LAYERS) t += Math.floor(dep[i][k] * 1000 / DENS_LOOSE[k]);", ""),
 # --- compaction
 ('compact_changes_mass', "for (const p of plans) for (const x of p.plan) cells[p.cell].packed[x.k] += x.l;", "for (const p of plans) for (const x of p.plan) { cells[p.cell].packed[x.k] += x.l; cells[p.cell].mass[x.k] -= x.l; }"),
 ('compact_step_unbounded', "const COMPACT_STEP = 100;", "const COMPACT_STEP = 100000;"),
 ('compact_packs_more_than_loose', "const l = Math.min(left, looseOf(c, k)); left -= l; if (l > 0) plan.push({ k, l });", "const l = Math.min(left, c.mass[k]); left -= l; if (l > 0) plan.push({ k, l });"),
 ('compact_rolls_protected', "for (const i of a.cells) noGround(i, 'compact', 'it must not be rolled');", ""),
 ('compact_nothing_is_fine', "if (total <= 0) fail('compact: nothing loose under the roller');", ""),
 ('packed_density_equals_loose', "const DENS_PACKED = { topsoil: 1500,", "const DENS_PACKED = { topsoil: 1100,"),
 ('height_ignores_packed_density', "Math.floor(c.packed[k] * 1000 / DENS_PACKED[k])", "Math.floor(c.packed[k] * 1000 / DENS_LOOSE[k])"),
 # --- slump
 ('slump_step_unbounded', "const SLUMP_MAX = 35; ", "const SLUMP_MAX = 3500;"),
 ('slump_passes_unbounded', "if (!isInt(passes) || passes < 1 || passes > SLUMP_PASSES) fail(", "if (!isInt(passes) || passes < 1) fail("),
 ('slump_mass_deleted', "cells[hi].mass[s.k] -= s.l; cells[lo].mass[s.k] += s.l; }", "cells[hi].mass[s.k] -= s.l; }"),
 ('slump_mass_duplicated', "cells[hi].mass[s.k] -= s.l; cells[lo].mass[s.k] += s.l; }", "cells[lo].mass[s.k] += s.l; }"),
 ('slump_material_changes', "cells[lo].mass[s.k] += s.l; }", "cells[lo].mass.topsoil += s.l; }"),
 ('slump_ignores_slope_limit', "if (ad <= SLOPE_MM) return 0;", "if (ad <= 0) return 0;"),
 ('slump_into_protected_or_bed', "if (cells[x].protected || cells[x].bed || cells[y].protected || cells[y].bed) return 0;", ""),
 ('slump_logs_when_nothing_moves', "if (moved > 0) note('slump', { kg: moved, cause: a.cause });", "note('slump', { kg: moved, cause: a.cause });"),
 ('slump_leaves_surplus_water', "for (const i of Array.from(touched).sort((p, q) => p - q)) settle(i);", ""),
 ('slump_uphill', "const hi = d > 0 ? x : y, lo = d > 0 ? y : x;", "const hi = d > 0 ? y : x, lo = d > 0 ? x : y;"),
 # --- water
 ('rain_overfills_cells', "kept += take; over += share - take; c.water += take;", "kept += share; c.water += share;"),
 ('rain_overflow_uncounted', "water.rain += a.amount; water.overflow += over;", "water.rain += a.amount;"),
 ('rain_remainder_dropped', "const share = base + (i < extra ? 1 : 0)", "const share = base"),
 ('rain_from_nowhere', "water.rain += a.amount; water.overflow += over;", "water.rain += a.amount + 1; water.overflow += over;"),
 ('drain_no_sink', "water.drainage += out;", ""),
 ('drain_nothing_is_fine', "if (out <= 0) fail('drain: no water in the ground to drain');", ""),
 ('plant_use_no_sink', "c.water -= a.amount; water.plantUse += a.amount;", "c.water -= a.amount;"),
 ('plant_use_more_than_held', "if (a.amount > c.water) fail('plantUse: cell '", "if (false) fail('plantUse: cell '"),
 ('plant_use_without_plant', "if (c.plant === null) fail('plantUse: cell ' + a.cell + ' has no plant');", ""),
 ('water_capacity_too_big', "t += Math.floor(c.mass[k] * RETAIN[k] / 1000);", "t += Math.floor(c.mass[k] * RETAIN[k] / 100);"),
 ('settle_drops_surplus_water', "if (c.water > cap) { water.overflow += c.water - cap; c.water = cap; }", "if (c.water > cap) { c.water = cap; }"),
 # --- beds and plants
 ('bed_needs_no_topsoil', "if (c.mass.topsoil < BED_MIN_TOPSOIL) fail(", "if (false) fail("),
 ('bed_topsoil_off_by_one', "if (c.mass.topsoil < BED_MIN_TOPSOIL) fail(", "if (c.mass.topsoil <= BED_MIN_TOPSOIL) fail("),
 ('bed_on_protected', "if (c.protected) fail('addBed: cell ' + a.cell + ' is protected vegetation');", ""),
 ('bed_twice', "if (c.bed) fail('addBed: cell ' + a.cell + ' is already a bed');", ""),
 ('plant_without_bed', "if (!c.bed) fail('plant: cell ' + a.cell + ' is not a bed');", ""),
 ('plant_over_plant', "if (c.plant !== null) fail('plant: cell ' + a.cell + ' already has a plant');", ""),
 ('plant_id_reused', "if (cells.some((x) => x.plant === a.id)) fail(", "if (false) fail("),
 # --- erosion
 ('erode_inland', "if (!cells[i].coastal) fail('erode: cell '", "if (false) fail('erode: cell '"),
 ('erode_is_deletion', "applyTake(cells[p.cell], p.plan, sediment.mass); settle(p.cell); }\n        note('erode'", "applyTake(cells[p.cell], p.plan, null); settle(p.cell); }\n        note('erode'"),
 ('erode_step_unbounded', "const ERODE_STEP = 40;", "const ERODE_STEP = 4000;"),
 ('erode_leaves_surplus_water', "applyTake(cells[p.cell], p.plan, sediment.mass); settle(p.cell); }", "applyTake(cells[p.cell], p.plan, sediment.mass); }"),
 ('erode_nothing_is_fine', "if (total <= 0) fail('erode: nothing erodible on those cells');", ""),
 # --- snapshot, restore, log
 ('restore_origin_not_checked', "if (tot[k] !== st.origin.mass[k]) fail(", "if (false) fail("),
 ('restore_allows_log_gap', "e.n !== i + 1 ||", ""),
 ('restore_allows_water_mismatch', "if (st.water.rain !== wsum) fail(", "if (false) fail("),
 ('restore_allows_full_bucket_overload', "if (sumOf(x.mass) > cap) fail(", "if (false) fail("),
 ('restore_allows_packed_over_mass', "if (c.packed[k] > c.mass[k]) fail(", "if (false) fail("),
 ('restore_allows_water_over_capacity', "if (c.water > capWater(c)) fail(", "if (false) fail("),
 ('restore_allows_orphan_plant', "if (!c.bed) fail('cell ' + i + ' has a plant but no bed');", ""),
 ('restore_allows_duplicate_plant', "if (plantIds.has(c.plant)) fail(", "if (false) fail("),
 ('restore_allows_extra_fields', "if (!sameKeys(st, top)) fail(", "if (false) fail("),
 ('restore_allows_negative_mass', "const isNat = (n) => isInt(n) && n >= 0;", "const isNat = (n) => isInt(n);"),
 ('restore_allows_fractional_mass', "const isInt = (n) => typeof n === 'number' && Number.isInteger(n);", "const isInt = (n) => typeof n === 'number' && isFinite(n);"),
 ('restore_allows_bad_deposit_cell', "!isInt(d.cell) || d.cell < 0 || d.cell >= n || seenDep.has(d.cell)", "!isInt(d.cell) || seenDep.has(d.cell)"),
 ('restore_allows_duplicate_pile', "!isId(p.id) || seenPile.has(p.id) ||", "!isId(p.id) ||"),
 ('restore_allows_bedrock_in_bucket', "if (x.mass.bedrock !== 0) fail('the ' + name + ' cannot hold bedrock');", ""),
 ('restore_allows_bed_on_protected', "if (c.bed && c.protected) fail(", "if (false) fail("),
 ('restore_allows_wrong_cell_count', "if (!Array.isArray(st.cells) || st.cells.length !== n) fail('bad cell count');", ""),
 ('restore_allows_oversize_patch', "st.w > MAX_SIDE || st.h > MAX_SIDE) fail('bad patch size');", "false) fail('bad patch size');"),
 ('restore_forgets_cause', "typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at '", "false) fail('bad log at '"),
 ('snapshot_drops_deposits', "deposits: dep.map((m, cell) => ({ cell, mass: m })).filter((d) => sumOf(d.mass) > 0),", "deposits: [],"),
 ('snapshot_drops_log_tail', "bucket, trailer, sediment, water, origin, log: logArr", "bucket, trailer, sediment, water, origin, log: logArr.slice(0, 1)"),
 ('snapshot_drops_piles', "piles: Array.from(piles.values()).sort(", "piles: [].concat(Array.from(piles.values()).slice(0, 1)).sort("),
 ('log_numbers_start_at_zero', "const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type }, f)); };", "const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length, type }, f)); };"),
 ('create_log_numbered_wrong', "log: [{ n: 1, type: 'create'", "log: [{ n: 0, type: 'create'"),
 ('view_aliases_ledger', "cell: (i) => (cellOk(i) ? cp(cells[i]) : null),", "cell: (i) => (cellOk(i) ? cells[i] : null),"),
 ('bucket_view_aliases_ledger', "bucket: () => cp({ mass: bucket.mass, total: sumOf(bucket.mass), capacity: caps.bucket }),", "bucket: () => ({ mass: bucket.mass, total: sumOf(bucket.mass), capacity: caps.bucket }),"),
 ('log_view_aliases_ledger', "log: () => logArr.map(cp),", "log: () => logArr,"),
 ('water_view_aliases_ledger', "water: () => cp(water),", "water: () => water,"),
 ('inventory_misses_deposits', "for (const m of dep) for (const k of MATERIALS) d[k] += m[k];", ""),
 ('inventory_misses_sediment', "bucket: bucket.mass, trailer: trailer.mass, sediment: sediment.mass });", "bucket: bucket.mass, trailer: trailer.mass, sediment: zm() });"),
 ('create_ignores_bad_mass', "for (const c of cells) for (const k of MATERIALS) origin[k] += isNat(c.mass[k]) ? c.mass[k] : 0;", "for (const c of cells) for (const k of MATERIALS) origin[k] += c.mass[k] > 0 ? c.mass[k] : 0; cells.forEach((c) => MATERIALS.forEach((k) => { if (c.mass[k] < 0) c.mass[k] = 0; }));"),
]

def run(cwd):
    for t in TESTS:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True, timeout=300)
        out = (p.stdout + p.stderr)
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''

def main():
    src = open(os.path.join(HERE, 'soil.js')).read()
    # the good version must pass first
    t, code, fl, _ = run(HERE)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    caught = 0; bad = []
    for name, old, new in M:
        if src.count(old) != 1:
            print('%-38s BAD MUTATION TEXT (found %d times)' % (name, src.count(old))); bad.append(name); continue
        d = tempfile.mkdtemp(prefix='mut_')
        try:
            shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
            shutil.copy(os.path.join(HERE, 'package.json'), d)
            open(os.path.join(d, 'soil.js'), 'w').write(src.replace(old, new, 1))
            try:
                t, code, fl, last = run(d)
            except subprocess.TimeoutExpired:
                bad.append(name); print('%-38s SURVIVED (tests hung)' % name); continue
            if code != 0 and fl:
                caught += 1; print('%-38s CAUGHT  %s' % (name, fl[:95]))
            else:
                bad.append(name); print('%-38s SURVIVED (exit=%s, no plain FAIL line) %s' % (name, code, last[:60]))
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    sys.exit(0 if caught == len(M) and not bad else 1)

main()
