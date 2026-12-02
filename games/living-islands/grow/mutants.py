#!/usr/bin/env python3
"""Mutant check for grow.js. Copies grow.js and tests to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the locked tests. Each mutant is tagged with the part (1 seed lots,
2 growth ledger, 3 harvest and transplant) so order/mutants_order.py can reuse the same list against the three
separate part files. Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['test_grow.js', 'test_grow_trace.js']

# (name, part, old text (must occur exactly once), new text)
M = [
 # ---------------- PART 1: seed lots and conditions table ----------------
 ('p1_rubble_is_soil', 1, "    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return", "    if (soil.surface === 'rubble') return { ok: true, reason: 'suitable' };\n    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return"),
 ('p1_gravel_is_soil', 1, "    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return", "    if (soil.surface === 'gravel') return { ok: true, reason: 'suitable' };\n    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return"),
 ('p1_bedrock_is_soil', 1, "    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return", "    if (soil.surface === 'bedrock') return { ok: true, reason: 'suitable' };\n    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return"),
 ('p1_thin_topsoil_off_by_one', 1, "if (soil.topsoilKg < lot.minTopsoilKg) return", "if (soil.topsoilKg < lot.minTopsoilKg - 1) return"),
 ('p1_thin_topsoil_ignored', 1, "    if (soil.topsoilKg < lot.minTopsoilKg) return { ok: false, reason: lot.name + ' needs ' + lot.minTopsoilKg + ' kg of topsoil, the plot has ' + soil.topsoilKg };\n", ""),
 ('p1_lot_soil_list_ignored', 1, "    if (lot.soil.indexOf(soil.surface) < 0) return { ok: false, reason: lot.name + ' does not grow in ' + soil.surface };\n", ""),
 ('p1_soil_shape_unchecked', 1, "SURFACES.indexOf(soil.surface) < 0 || !isNat(soil.topsoilKg)) fail('soilSuitable", "false) fail('soilSuitable"),
 ('p1_soil_reason_blank', 1, "return { ok: false, reason: soil.surface + ' is not growing soil' };", "return { ok: false, reason: '' };"),
 ('p1_exposure_limit_ignored', 1, "    if (cond.exposure > lot.maxExposure) return { verdict: 'wilt', reason: 'too exposed' };\n", ""),
 ('p1_exposure_limit_off_by_one', 1, "if (cond.exposure > lot.maxExposure) return", "if (cond.exposure >= lot.maxExposure) return"),
 ('p1_bad_weather_without_exposure', 1, "if (cond.exposure >= 1 && lot.badWeather.indexOf", "if (cond.exposure >= 0 && lot.badWeather.indexOf"),
 ('p1_bad_weather_needs_more_exposure', 1, "if (cond.exposure >= 1 && lot.badWeather.indexOf", "if (cond.exposure >= 2 && lot.badWeather.indexOf"),
 ('p1_bad_weather_ignored', 1, "    if (cond.exposure >= 1 && lot.badWeather.indexOf(cond.weather) >= 0) return { verdict: 'wilt', reason: 'bad weather: ' + cond.weather };\n", ""),
 ('p1_dry_seed_wilts', 1, "return i === 0 ? { verdict: 'hold', reason: 'the seed is dry' } : { verdict: 'wilt', reason: 'too dry' };", "return { verdict: 'wilt', reason: 'too dry' };"),
 ('p1_dry_sprout_only_holds', 1, "return i === 0 ? { verdict: 'hold', reason: 'the seed is dry' } : { verdict: 'wilt', reason: 'too dry' };", "return { verdict: 'hold', reason: 'the seed is dry' };"),
 ('p1_dry_ignored', 1, "if (lot.water[i] > 0 && !cond.watered) return", "if (false && !cond.watered) return"),
 ('p1_light_ignored', 1, "    if (cond.light < lot.minLight) return { verdict: 'hold', reason: 'too dark' };\n", ""),
 ('p1_light_off_by_one', 1, "if (cond.light < lot.minLight) return", "if (cond.light <= lot.minLight) return"),
 ('p1_season_ignored', 1, "    if (lot.seasons.indexOf(cond.season) < 0) return { verdict: 'hold', reason: 'out of season' };\n", ""),
 ('p1_season_wilts', 1, "return { verdict: 'hold', reason: 'out of season' };", "return { verdict: 'wilt', reason: 'out of season' };"),
 ('p1_dark_wilts', 1, "return { verdict: 'hold', reason: 'too dark' };", "return { verdict: 'wilt', reason: 'too dark' };"),
 ('p1_harvestable_keeps_growing', 1, "if (i >= 4) return { verdict: 'hold', reason: 'ready to be picked' };", "if (i >= 4) return { verdict: 'grow', reason: 'ready to be picked' };"),
 ('p1_dark_beats_dry', 1, "    if (lot.water[i] > 0 && !cond.watered) return", "    if (cond.light < lot.minLight) return { verdict: 'hold', reason: 'too dark' };\n    if (lot.water[i] > 0 && !cond.watered) return"),
 ('p1_season_beats_dry', 1, "    if (lot.water[i] > 0 && !cond.watered) return", "    if (lot.seasons.indexOf(cond.season) < 0) return { verdict: 'hold', reason: 'out of season' };\n    if (lot.water[i] > 0 && !cond.watered) return"),
 ('p1_conditions_unchecked', 1, "    checkConditions(cond, 'judge');\n", ""),
 ('p1_conditions_extra_key_ok', 1, "if (!sameKeys(c, ['watered', 'light', 'exposure', 'season', 'weather'])) fail(", "if (!c || typeof c !== 'object') fail("),
 ('p1_light_range_open', 1, "if (!isInt(c.light) || c.light < 0 || c.light > 3) fail(label + ': light must", "if (!isInt(c.light) || c.light < 0 || c.light > 4) fail(label + ': light must"),
 ('p1_watered_any_value', 1, "if (typeof c.watered !== 'boolean') fail(label + ': watered must be true or false');", ""),
 ('p1_judge_changes_input', 1, "    checkConditions(cond, 'judge');\n", "    checkConditions(cond, 'judge'); cond.used = true;\n"),
 ('p1_water_need_shifted', 1, "return lot.water[stageOrFail(stage, 'waterNeed')]; }", "return lot.water[Math.max(0, stageOrFail(stage, 'waterNeed') - 1)]; }"),
 ('p1_ticks_harvestable_zero', 1, "return i >= 4 ? null : lot.ticks[i]; }", "return i >= 4 ? 0 : lot.ticks[i]; }"),
 ('p1_next_stage_wraps', 1, "return i >= 4 ? null : STAGES[i + 1]; }", "return i >= 4 ? STAGES[0] : STAGES[i + 1]; }"),
 ('p1_getlot_shares_table', 1, "has(LOTS, id) ? cp(LOTS[id]) : null);", "has(LOTS, id) ? LOTS[id] : null);"),
 ('p1_getlot_proto_names', 1, "(typeof id === 'string' && has(LOTS, id) ? cp(LOTS[id]) : null);", "(typeof id === 'string' && id in LOTS ? cp(LOTS[id]) : null);"),
 ('p1_lists_not_frozen', 1, "[STAGES, SEASONS, WEATHERS, SURFACES, LOT_IDS].forEach(Object.freeze);\n", ""),
 ('p1_table_sunbean_water', 1, "water: [1, 1, 2, 2, 0], ticks: [2, 3, 3, 4]", "water: [1, 1, 2, 3, 0], ticks: [2, 3, 3, 4]"),
 ('p1_table_kale_harvests', 1, "seedsPerHarvest: 1, maxHarvests: 3 }", "seedsPerHarvest: 1, maxHarvests: 4 }"),
 ('p1_table_pine_seeds', 1, "seedsPerHarvest: 0, maxHarvests: 4 }", "seedsPerHarvest: 1, maxHarvests: 4 }"),
 ('p1_table_mint_sand', 1, "soil: ['topsoil', 'clay', 'sand'], minTopsoilKg: 100, startStage: 'seed'", "soil: ['topsoil', 'clay'], minTopsoilKg: 100, startStage: 'seed'"),
 ('p1_stage_list_wrong', 1, "const STAGES = ['seed', 'sprout', 'young', 'mature', 'harvestable'];", "const STAGES = ['seed', 'sprout', 'young', 'mature', 'ripe'];"),
 ('p1_wilt_max_wrong', 1, "const WILT_MAX = 3;", "const WILT_MAX = 4;"),
 ('p1_lot_ids_unsorted', 1, "const LOT_IDS = Object.keys(LOTS).sort();", "const LOT_IDS = Object.keys(LOTS).reverse();"),

 # ---------------- PART 2: the growth ledger ----------------
 # witnesses, cause, op
 ('p2_witness_false_passes', 2, "if (w[k] !== true) fail(label + ': witness '", "if (w[k] == null) fail(label + ': witness '"),
 ('p2_witness_truthy_passes', 2, "if (w[k] !== true) fail(label + ': witness '", "if (!w[k]) fail(label + ': witness '"),
 ('p2_id_length_unbounded', 2, "const isId = (s) => typeof s === 'string' && s.length <= 40 && ID.test(s);", "const isId = (s) => typeof s === 'string' && ID.test(s);"),
 ('p2_ispos_accepts_zero', 2, "const isPos = (n) => isInt(n) && n > 0;", "const isPos = (n) => isInt(n) && n >= 0;"),
 # transact: the one door
 ('p2_replay_reruns', 2, "          return Object.assign(cp(e.result), { replayed: true });", "          break;"),
 ('p2_replay_not_marked', 2, "return Object.assign(cp(e.result), { replayed: true });", "return cp(e.result);"),
 ('p2_replay_other_args_ok', 2, "          if (e.fp !== fp) fail(label + ': op ' + spec.op + ' was already used for a different call');\n", ""),
 ('p2_fingerprint_has_cause', 2, "const fp = canon({ type: spec.type, args: spec.args });", "const fp = canon({ type: spec.type, args: spec.args, cause: spec.cause });"),
 ('p2_fingerprint_ignores_args', 2, "const fp = canon({ type: spec.type, args: spec.args });", "const fp = canon({ type: spec.type });"),
 ('p2_fingerprint_ignores_type', 2, "const fp = canon({ type: spec.type, args: spec.args });", "const fp = canon({ args: spec.args });"),
 ('p2_draft_shared_with_garden', 2, "S = cp(draft); logArr.push(cp(entry));", "S = draft; logArr.push(cp(entry));"),
 ('p2_result_shared_with_log', 2, "S = cp(draft); logArr.push(cp(entry));\n      return cp(result);", "S = cp(draft); logArr.push(entry);\n      return result;"),
 ('p2_audit_before_commit_skipped', 2, "      try { validate(Object.assign({}, draft, { log: logArr.concat([entry]) })); } catch (e) { fail(label + ': refused, it would break the books: ' + e.message); }\n", ""),
 ('p2_record_overwrites_entry', 2, "const entry = Object.assign({}, out.record || {}, { n: logArr.length + 1, type: spec.type, op: spec.op, fp, cause: spec.cause, result });", "const entry = Object.assign({ n: logArr.length + 1, type: spec.type, op: spec.op, fp, cause: spec.cause, result }, out.record || {});"),
 ('p2_result_ok_overwritable', 2, "const result = Object.assign({}, out.result || {}, { ok: true });", "const result = Object.assign({ ok: true }, out.result || {});"),
 ('p2_log_number_repeats', 2, "const entry = Object.assign({}, out.record || {}, { n: logArr.length + 1,", "const entry = Object.assign({}, out.record || {}, { n: logArr.length,"),
 # tender
 ('p2_tender_no_stock', 2, "          d.stock[a.lot] += a.count;\n          return { result: { lot: a.lot, stock", "          d.stock[a.lot] += 0;\n          return { result: { lot: a.lot, stock"),
 ('p2_tender_no_witness', 2, "          need(a.witness, ['orderDelivered'], 'tender');\n", ""),
 ('p2_tender_order_not_kept', 2, "          d.orders.push({ id: a.order, lot: a.lot, count: a.count });\n", ""),
 # holes
 ('p2_hole_twice_ok', 2, "          if (p.hole) fail('prepareHole: plot ' + p.id + ' already has a hole');\n", ""),
 ('p2_hole_not_marked', 2, "          p.hole = true;\n          return { result: { plot: p.id }", "          return { result: { plot: p.id }"),
 ('p2_hole_witness_weak', 2, "['dibberTouchesGround', 'holeClear'], 'prepareHole'", "['dibberTouchesGround'], 'prepareHole'"),
 # planting
 ('p2_plant_without_hole', 2, "          if (!p.hole) fail('plant: plot ' + p.id + ' has no prepared hole');\n", ""),
 ('p2_plant_soil_check_dropped', 2, "          if (!s.ok) fail('plant: ' + s.reason);\n", ""),
 ('p2_plant_free_seeds', 2, "          d.stock[a.lot] -= 1;\n          p.hole = false; p.plant = a.id;", "          p.hole = false; p.plant = a.id;"),
 ('p2_plant_hole_kept', 2, "          p.hole = false; p.plant = a.id;\n", "          p.plant = a.id;\n"),
 ('p2_plant_sapling_witness_seed', 2, "need(a.witness, lot.kind === 'sapling' ? ['holePrepared', 'rootBallHeld', 'stemNotGripped'] : ['holePrepared', 'seedPlaced'], 'plant');", "need(a.witness, ['holePrepared', 'seedPlaced'], 'plant');"),
 ('p2_plant_sapling_stem_ok', 2, "['holePrepared', 'rootBallHeld', 'stemNotGripped'] : ['holePrepared', 'seedPlaced']", "['holePrepared', 'rootBallHeld'] : ['holePrepared', 'seedPlaced']"),
 ('p2_plant_seed_needs_roots', 2, "['holePrepared', 'rootBallHeld', 'stemNotGripped'] : ['holePrepared', 'seedPlaced']", "['holePrepared', 'rootBallHeld', 'stemNotGripped'] : ['holePrepared']"),
 ('p2_plant_sapling_starts_seed', 2, "stage: lot.startStage, progress: 0, wilt: 0, water: 0,", "stage: 'seed', progress: 0, wilt: 0, water: 0,"),
 ('p2_plant_starts_wilted', 2, "stage: lot.startStage, progress: 0, wilt: 0, water: 0,", "stage: lot.startStage, progress: 0, wilt: 1, water: 0,"),
 ('p2_plants_unsorted', 2, "          d.plants.sort(byId);\n", ""),
 # water and rain
 ('p2_water_tank_not_debited', 2, "          t.litres -= a.litres; q.water += a.litres;", "          q.water += a.litres;"),
 ('p2_water_plant_not_credited', 2, "          t.litres -= a.litres; q.water += a.litres;", "          t.litres -= a.litres;"),
 ('p2_water_zero_ok', 2, "if (!isPos(a.litres)) fail('water: litres must be a positive whole number');", "if (!isInt(a.litres) || a.litres < 0) fail('water: litres must be a positive whole number');"),
 ('p2_water_witness_weak', 2, "['waterFlowing', 'nozzleOverPlant'], 'water'", "['waterFlowing'], 'water'"),
 ('p2_rain_not_counted', 2, "t.litres += a.litres; d.water.collected += a.litres;", "t.litres += a.litres;"),
 ('p2_rain_counted_twice', 2, "t.litres += a.litres; d.water.collected += a.litres;", "t.litres += a.litres; d.water.collected += a.litres; d.water.origin += a.litres;"),
 ('p2_rain_limit_open', 2, "if (!isPos(a.litres) || a.litres > MAX_RAIN) fail('collectRain", "if (!isPos(a.litres)) fail('collectRain"),
 ('p2_rain_witness_weak', 2, "['rainFalling', 'inletOpen'], 'collectRain'", "['rainFalling'], 'collectRain'"),
 # ticks
 ('p2_tick_number_unchecked', 2, "          if (!isInt(a.tick) || a.tick !== d.tick + 1) fail(", "          if (!isInt(a.tick)) fail("),
 ('p2_tick_number_may_jump', 2, "a.tick !== d.tick + 1) fail('tick: ticks go one at a time", "a.tick < d.tick + 1) fail('tick: ticks go one at a time"),
 ('p2_tick_light_unchecked', 2, "          if (!isInt(c.light) || c.light < 0 || c.light > 3) fail('tick: light must be a whole number 0 to 3');\n", ""),
 ('p2_tick_season_unchecked', 2, "          if (P1.SEASONS.indexOf(c.season) < 0) fail('tick: season must be one of ' + P1.SEASONS.join(', '));\n", ""),
 ('p2_tick_conditions_extra_ok', 2, "if (!sameKeys(c, ['light', 'exposure', 'season', 'weather'])) fail('tick: conditions", "if (!c || typeof c !== 'object') fail('tick: conditions"),
 ('p2_tick_time_not_counted', 2, "          d.tick += 1;\n", ""),
 ('p2_tick_ignores_shelter', 2, "exposure: Math.max(0, c.exposure - plot.shelter),", "exposure: c.exposure,"),
 ('p2_tick_shelter_not_floored', 2, "exposure: Math.max(0, c.exposure - plot.shelter),", "exposure: c.exposure - plot.shelter,"),
 ('p2_tick_harvestable_not_waiting', 2, "if (q.spent || q.stage === 'harvestable') ev = 'waiting';", "if (q.spent) ev = 'waiting';"),
 ('p2_tick_spent_not_waiting', '2:3', "if (q.spent || q.stage === 'harvestable') ev = 'waiting';", "if (q.stage === 'harvestable') ev = 'waiting';"),
 ('p2_tick_water_not_used', 2, "if (watered) { q.water -= n; d.water.used += n; }", "if (watered) { d.water.used += n; }"),
 ('p2_tick_used_not_counted', 2, "if (watered) { q.water -= n; d.water.used += n; }", "if (watered) { q.water -= n; }"),
 ('p2_tick_takes_partial_water', 2, "if (watered) { q.water -= n; d.water.used += n; }", "if (n > 0 && q.water > 0) { const t = Math.min(n, q.water); q.water -= t; d.water.used += t; }"),
 ('p2_tick_judge_always_watered', 2, "watered: n === 0 || watered,", "watered: true,"),
 ('p2_tick_wilt_unbounded', 2, "q.wilt = Math.min(P1.WILT_MAX, q.wilt + 1); ev = 'wilted';", "q.wilt = q.wilt + 1; ev = 'wilted';"),
 ('p2_tick_wilt_never_grows', 2, "q.wilt = Math.min(P1.WILT_MAX, q.wilt + 1); ev = 'wilted';", "ev = 'wilted';"),
 ('p2_tick_no_recovery', 2, "else if (q.wilt > 0) { q.wilt -= 1; ev = 'recovered'; }", "else if (q.wilt > 0) { ev = 'recovered'; }"),
 ('p2_tick_recover_and_grow', 2, "else if (q.wilt > 0) { q.wilt -= 1; ev = 'recovered'; }", "else if (q.wilt > 0) { q.wilt -= 1; q.progress += 1; ev = 'recovered'; }"),
 ('p2_tick_recover_at_once', 2, "else if (q.wilt > 0) { q.wilt -= 1; ev = 'recovered'; }", "else if (q.wilt > 0) { q.wilt = 0; ev = 'recovered'; }"),
 ('p2_tick_grows_while_wilted', 2, "              else if (q.wilt > 0) { q.wilt -= 1; ev = 'recovered'; }\n              else {", "              else {"),
 ('p2_tick_advance_threshold', 2, "if (q.progress >= lot.ticks[si]) { q.stage", "if (q.progress > lot.ticks[si]) { q.stage"),
 ('p2_tick_progress_kept_on_advance', 2, "q.stage = P1.STAGES[si + 1]; q.progress = 0; ev = 'advanced';", "q.stage = P1.STAGES[si + 1]; ev = 'advanced';"),
 ('p2_tick_double_progress', 2, "q.progress += 1; ev = 'grew';", "q.progress += 2; ev = 'grew';"),
 ('p2_tick_hold_event_wrong', 2, "else if (j.verdict === 'hold') ev = 'held';", "else if (j.verdict === 'hold') ev = 'waiting';"),
 ('p2_tick_log_no_conditions', 2, "record: { tick: d.tick, conditions: cp(c), summary: tot } };", "record: { tick: d.tick, summary: tot } };"),
 ('p2_tick_witness_weak', 2, "['clockTicked', 'conditionsRead'], 'tick'", "['clockTicked'], 'tick'"),
 ('p2_tick_events_missing_plant', 2, "events.push({ plant: q.id, event: ev, stage: q.stage, wilt: q.wilt });", "events.push({ event: ev, stage: q.stage, wilt: q.wilt });"),
 # creation and views
 ('p2_create_origin_wrong', 2, "water: { origin, collected: 0, used: 0 }, yielded: {},", "water: { origin: 0, collected: 0, used: 0 }, yielded: {},"),
 ('p2_create_plots_unsorted', 2, "plots: plots.sort(byId), tanks:", "plots: plots, tanks:"),
 ('p2_create_cause_not_logged', 2, "fp: 'create', cause: a.cause, result: { ok: true } }]", "fp: 'create', cause: 'create', result: { ok: true } }]"),
 ('p2_view_plot_shared', 2, "getPlot: (id) => { const p = S.plots.find((x) => x.id === id); return p ? cp(p) : null; },", "getPlot: (id) => { const p = S.plots.find((x) => x.id === id); return p ? p : null; },"),
 ('p2_view_log_shared', 2, "getLog: () => logArr.map(cp),", "getLog: () => logArr,"),
 ('p2_view_tank_shared', 2, "getTank: (id) => { const p = S.tanks.find((x) => x.id === id); return p ? cp(p) : null; },", "getTank: (id) => { const p = S.tanks.find((x) => x.id === id); return p ? p : null; },"),
 ('p2_snapshot_shared', 2, "snapshot: () => cp(Object.assign({}, S, { log: logArr }))", "snapshot: () => Object.assign({}, S, { log: logArr })"),
 ('p2_water_totals_wrong', 2, "inPlants: s.plants.reduce((x, p) => x + p.water, 0), used: s.water.used };", "inPlants: 0, used: s.water.used };"),
 # validation (what restore must reject)
 ('p2_validate_tick_fraction', 2, "if (!isNat(st.tick)) fail('bad tick');", ""),
 ('p2_validate_plot_dup', 2, "if (!isId(p.id) || plotById.has(p.id)) fail('bad or repeated plot id');", "if (!isId(p.id)) fail('bad or repeated plot id');"),
 ('p2_validate_surface', 2, "if (P1.SURFACES.indexOf(p.surface) < 0) fail('plot ' + p.id + ' has a bad surface');", ""),
 ('p2_validate_shelter', 2, "if (!isInt(p.shelter) || p.shelter < 0 || p.shelter > 2) fail('plot ' + p.id + ' has bad shelter');", ""),
 ('p2_validate_protected_hole', 2, "if (p.protected && (p.plant !== null || p.hole)) fail(", "if (false) fail("),
 ('p2_validate_hole_and_plant', 2, "if (p.plant !== null && p.hole) fail('plot ' + p.id + ' has both a hole and a plant');", ""),
 ('p2_validate_bedrock_hole', 2, "if (p.hole && p.surface === 'bedrock') fail('plot ' + p.id + ' has a hole in bedrock');", ""),
 ('p2_validate_tank_capacity', 2, "|| !isNat(t.litres) || t.litres > t.capacity) fail('tank '", "|| !isNat(t.litres)) fail('tank '"),
 ('p2_validate_tank_dup', 2, "if (!sameKeys(t, ['id', 'capacity', 'litres']) || !isId(t.id) || tankIds.has(t.id)) fail('bad tank');", "if (!sameKeys(t, ['id', 'capacity', 'litres']) || !isId(t.id)) fail('bad tank');"),
 ('p2_validate_store_dup', 2, "if (!sameKeys(s, ['id', 'capacity', 'items']) || !isId(s.id) || storeIds.has(s.id)) fail('bad store');", "if (!sameKeys(s, ['id', 'capacity', 'items']) || !isId(s.id)) fail('bad store');"),
 ('p2_validate_store_capacity', '2:3', "      if (itemsSum(s.items) > s.capacity) fail('store ' + s.id + ' holds more than its capacity');\n", ""),
 ('p2_validate_store_cap_value', 2, "if (!isPos(s.capacity) || s.capacity > 100000) fail('store '", "if (!isNat(s.capacity) || s.capacity > 100000) fail('store '"),
 ('p2_validate_plant_dup', 2, "if (!isId(q.id) || plantIds.has(q.id)) fail('bad or repeated plant id');", "if (!isId(q.id)) fail('bad or repeated plant id');"),
 ('p2_validate_plant_start_stage', 2, "      if (si < STAGE_I(lot.startStage)) fail('plant ' + q.id + ' is younger than its lot can start');\n", ""),
 ('p2_validate_plant_plot_agree', 2, "      if (plot.plant !== q.id) fail('plant ' + q.id + ' and plot ' + q.plot + ' disagree');\n", ""),
 ('p2_validate_progress_range', 2, "(si < 4 ? q.progress >= lot.ticks[si] : q.progress !== 0)) fail(", "(si < 4 ? q.progress > lot.ticks[si] : q.progress !== 0)) fail("),
 ('p2_validate_wilt_range', 2, "if (!isInt(q.wilt) || q.wilt < 0 || q.wilt > P1.WILT_MAX) fail(", "if (!isInt(q.wilt) || q.wilt < 0) fail("),
 ('p2_validate_plant_water_cap', 2, "if (!isNat(q.water) || q.water > lot.waterCap) fail(", "if (!isNat(q.water)) fail("),
 ('p2_validate_spent_flag', '2:3', "if (typeof q.spent !== 'boolean' || q.spent !== (q.harvests === lot.maxHarvests)) fail(", "if (typeof q.spent !== 'boolean') fail("),
 ('p2_validate_spent_rests', '2:3', "      if (q.spent && (q.stage !== 'mature' || q.progress !== 0)) fail('plant ' + q.id + ' is spent but not resting as mature');\n", ""),
 ('p2_validate_wilted_harvestable', 2, "      if (q.stage === 'harvestable' && q.wilt !== 0) fail('plant ' + q.id + ' is wilted but harvestable');\n", ""),
 ('p2_validate_soil', 2, "      if (!soilOk(q.lot, plot)) fail('plant ' + q.id + ' is on soil that does not suit ' + q.lot);\n", ""),
 ('p2_validate_plot_names_plant', 2, "      if (q.plot !== p.id) fail('plot ' + p.id + ' names plant ' + q.id + ' which lives on plot ' + q.plot);\n", ""),
 ('p2_validate_plot_plant_exists', 2, "      if (!q) fail('plot ' + p.id + ' names a plant that does not exist');\n", "      if (!q) continue;\n"),
 ('p2_validate_order_dup', 2, "if (!sameKeys(o, ['id', 'lot', 'count']) || !isId(o.id) || orderIds.has(o.id)) fail('bad or repeated tender order');", "if (!sameKeys(o, ['id', 'lot', 'count']) || !isId(o.id)) fail('bad or repeated tender order');"),
 ('p2_validate_order_count', 2, "|| !isPos(o.count) || o.count > MAX_ORDER) fail('tender order '", "|| o.count > MAX_ORDER) fail('tender order '"),
 ('p2_validate_order_count_max', 2, "|| !isPos(o.count) || o.count > MAX_ORDER) fail('tender order '", "|| !isPos(o.count)) fail('tender order '"),
 ('p2_validate_stock_fields', 2, "if (!sameKeys(st.stock, P1.LOT_IDS) || !sameKeys(st.seedsFromHarvest, P1.LOT_IDS)) fail('bad stock fields');", ""),
 ('p2_validate_stock_nat', 2, "if (!isNat(st.stock[k]) || !isNat(st.seedsFromHarvest[k])) fail('bad stock count for ' + k);", ""),
 ('p2_validate_seeds_from_harvest', 2, "      if (st.seedsFromHarvest[k] !== harvestSeeds[k]) fail('seeds saved from harvests of ' + k + ' do not match the plants');\n", ""),
 ('p2_validate_stock_sum', 2, "      if (fromTender[k] + st.seedsFromHarvest[k] - perLot[k] !== st.stock[k]) fail('stock of ' + k + ' does not add up: ordered + saved - planted');\n", ""),
 ('p2_validate_water_sum', 2, "    if (st.water.origin + st.water.collected !== tankSum + plantWater + st.water.used) fail(", "    if (false) fail("),
 ('p2_validate_water_nat', 2, "for (const k of ['origin', 'collected', 'used']) if (!isNat(st.water[k])) fail('bad water ledger ' + k);", ""),
 ('p2_validate_yield_vs_plants', '2:3', "      if ((st.yielded[k] || 0) !== (harvestYield[k] || 0)) fail('harvest of ' + k + ' does not match the plants');\n", ""),
 ('p2_validate_yield_vs_stores', 2, "      if ((storeTot[k] || 0) !== (st.yielded[k] || 0)) fail('stores hold '", "      if (false) fail('stores hold '"),
 ('p2_validate_yield_item', 2, "    for (const k of Object.keys(st.yielded)) if (!yieldItems[k] || !isPos(st.yielded[k])) fail('bad yield count for ' + k);\n", ""),
 ('p2_validate_store_item_unknown', 2, "    for (const k of Object.keys(storeTot)) if (!yieldItems[k]) fail('a store holds an item nobody can harvest: ' + k);\n", ""),
 ('p2_validate_log_gap', 2, "if (!e || typeof e !== 'object' || e.n !== i + 1 || !isId(e.type)", "if (!e || typeof e !== 'object' || !isId(e.type)"),
 ('p2_validate_log_cause', 2, "|| typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1));", ") fail('bad log at ' + (i + 1));"),
 ('p2_validate_log_op_dup', 2, "if (!isId(e.op) || ops.has(e.op) || typeof e.fp", "if (!isId(e.op) || typeof e.fp"),
 ('p2_validate_log_result', 2, "|| !e.result || typeof e.result !== 'object' || e.result.ok !== true) fail('bad log at ' + (i + 1));", ") fail('bad log at ' + (i + 1));"),
 ('p2_validate_log_starts_create', 2, "    if (st.log.length < 1 || st.log[0].type !== 'create') fail('the log must begin with create');\n", ""),
 ('p2_validate_plots_nonempty', 2, "if (!Array.isArray(st.plots) || st.plots.length < 1 || st.plots.length > MAX_PLOTS) fail('bad plots');", "if (!Array.isArray(st.plots) || st.plots.length > MAX_PLOTS) fail('bad plots');"),
 ('p2_create_too_many_plots', 2, "const MAX_PLOTS = 24,", "const MAX_PLOTS = 240,"),
 ('p2_create_too_many_tanks', 2, "MAX_TANKS = 6,", "MAX_TANKS = 60,"),
 ('p2_create_too_many_stores', 2, "MAX_STORES = 6,", "MAX_STORES = 60,"),
 ('p2_check_witness_not_exported', 2, "checkWitness: need, MAX_ORDER };", "MAX_ORDER };"),
 ('p2_audit_checks_nothing', 2, "function audit(g) { validate(cp(g.snapshot())); return true; }", "function audit(g) { return true; }"),

 # ---------------- PART 3: harvest and transplant ----------------
 ('p3_harvest_no_witness', 3, "      P2.checkWitness(a.witness, ['fruitInHand', 'storeOpen'], 'harvest');\n", ""),
 ('p3_harvest_witness_weak', 3, "['fruitInHand', 'storeOpen'], 'harvest'", "['fruitInHand'], 'harvest'"),
 ('p3_harvest_unripe', 3, "      if (q.stage !== 'harvestable') fail('harvest: plant ' + q.id + ' is ' + q.stage + ', not harvestable');\n", ""),
 ('p3_harvest_wrong_store', 3, "const s = d.stores.find((x) => x.id === a.store);", "const s = d.stores[0];"),
 ('p3_harvest_store_cap_off_by_one', 3, "if (have + lot.yield.count > s.capacity) fail('harvest: store", "if (have + lot.yield.count >= s.capacity) fail('harvest: store"),
 ('p3_harvest_yield_doubled', 3, "s.items[lot.yield.item] = (s.items[lot.yield.item] || 0) + lot.yield.count;", "s.items[lot.yield.item] = (s.items[lot.yield.item] || 0) + lot.yield.count * 2;"),
 ('p3_harvest_not_in_store', 3, "      s.items[lot.yield.item] = (s.items[lot.yield.item] || 0) + lot.yield.count;\n", ""),
 ('p3_harvest_not_counted', 3, "      d.yielded[lot.yield.item] = (d.yielded[lot.yield.item] || 0) + lot.yield.count;\n", ""),
 ('p3_harvest_seeds_lost', 3, "d.stock[q.lot] += lot.seedsPerHarvest; d.seedsFromHarvest[q.lot] += lot.seedsPerHarvest;", "d.seedsFromHarvest[q.lot] += lot.seedsPerHarvest;"),
 ('p3_harvest_seeds_not_sourced', 3, "d.stock[q.lot] += lot.seedsPerHarvest; d.seedsFromHarvest[q.lot] += lot.seedsPerHarvest;", "d.stock[q.lot] += lot.seedsPerHarvest;"),
 ('p3_harvest_extra_seed', 3, "d.stock[q.lot] += lot.seedsPerHarvest; d.seedsFromHarvest[q.lot] += lot.seedsPerHarvest;", "d.stock[q.lot] += lot.seedsPerHarvest + 1; d.seedsFromHarvest[q.lot] += lot.seedsPerHarvest + 1;"),
 ('p3_harvest_count_not_kept', 3, "      q.harvests += 1; q.stage = 'mature'; q.progress = 0;\n", "      q.stage = 'mature'; q.progress = 0;\n"),
 ('p3_harvest_resets_to_seed', 3, "q.harvests += 1; q.stage = 'mature'; q.progress = 0;", "q.harvests += 1; q.stage = 'seed'; q.progress = 0;"),
 ('p3_harvest_stays_ripe', 3, "q.harvests += 1; q.stage = 'mature'; q.progress = 0;", "q.harvests += 1; q.progress = 0;"),
 ('p3_harvest_back_to_young', 3, "q.harvests += 1; q.stage = 'mature'; q.progress = 0;", "q.harvests += 1; q.stage = 'young'; q.progress = 0;"),
 ('p3_harvest_never_spent', 3, "      q.spent = q.harvests >= lot.maxHarvests;\n", "      q.spent = false;\n"),
 ('p3_harvest_spent_early', 3, "q.spent = q.harvests >= lot.maxHarvests;", "q.spent = q.harvests >= 1;"),
 ('p3_harvest_result_count_wrong', 3, "item: lot.yield.item, count: lot.yield.count, seeds: lot.seedsPerHarvest, store: s.id, harvests: q.harvests, spent: q.spent },", "item: lot.yield.item, count: 0, seeds: lot.seedsPerHarvest, store: s.id, harvests: q.harvests, spent: q.spent },"),
 ('p3_harvest_result_spent_wrong', 3, "store: s.id, harvests: q.harvests, spent: q.spent },", "store: s.id, harvests: q.harvests, spent: false },"),
 ('p3_harvest_log_no_record', 3, "        record: { plant: q.id, store: s.id, item: lot.yield.item, count: lot.yield.count, seeds: lot.seedsPerHarvest } };", "        record: {} };"),
 ('p3_harvest_fingerprint_no_store', 3, "args: { plant: a.plant, store: a.store, witness: a.witness } }, (d) => {", "args: { plant: a.plant, witness: a.witness } }, (d) => {"),
 ('p3_harvest_fingerprint_no_plant', 3, "args: { plant: a.plant, store: a.store, witness: a.witness } }, (d) => {", "args: { store: a.store, witness: a.witness } }, (d) => {"),
 ('p3_harvest_type_wrong', 3, "return g.transact({ type: 'harvest', op: a.op,", "return g.transact({ type: 'pick', op: a.op,"),
 ('p3_transplant_no_witness', 3, "      P2.checkWitness(a.witness, ['holePrepared', 'rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant');\n", ""),
 ('p3_transplant_stem_ok', 3, "['holePrepared', 'rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant'", "['holePrepared', 'rootBallHeld', 'carrierClear'], 'transplant'"),
 ('p3_transplant_carrier_ok', 3, "['holePrepared', 'rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant'", "['holePrepared', 'rootBallHeld', 'stemNotGripped'], 'transplant'"),
 ('p3_transplant_roots_ok', 3, "['holePrepared', 'rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant'", "['holePrepared', 'stemNotGripped', 'carrierClear'], 'transplant'"),
 ('p3_transplant_hole_witness_ok', 3, "['holePrepared', 'rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant'", "['rootBallHeld', 'stemNotGripped', 'carrierClear'], 'transplant'"),
 ('p3_transplant_seed_allowed', 3, "      if (q.stage === 'seed') fail('transplant: a seed has no root ball to move');\n", ""),
 ('p3_transplant_from_anywhere', 3, "      if (!from.nursery) fail('transplant: plant ' + q.id + ' is not in the nursery');\n", ""),
 ('p3_transplant_into_tray', 3, "      if (to.nursery) fail('transplant: plot ' + to.id + ' is a nursery tray, not a plot');\n", ""),
 ('p3_transplant_no_hole_ok', 3, "      if (!to.hole) fail('transplant: plot ' + to.id + ' has no prepared hole');\n", ""),
 ('p3_transplant_soil_ignored', 3, "      if (!s.ok) fail('transplant: ' + s.reason);\n", ""),
 ('p3_transplant_hole_kept', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "from.plant = null; to.plant = q.id; q.plot = to.id;"),
 ('p3_transplant_old_plot_keeps_plant', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "to.plant = q.id; to.hole = false; q.plot = to.id;"),
 ('p3_transplant_plant_not_moved', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "from.plant = null; to.plant = q.id; to.hole = false;"),
 ('p3_transplant_plot_not_marked', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "from.plant = null; to.hole = false; q.plot = to.id;"),
 ('p3_transplant_resets_progress', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id; q.progress = 0;"),
 ('p3_transplant_clears_wilt', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id; q.wilt = 0;"),
 ('p3_transplant_old_hole_left', 3, "from.plant = null; to.plant = q.id; to.hole = false; q.plot = to.id;", "from.plant = null; from.hole = true; to.plant = q.id; to.hole = false; q.plot = to.id;"),
 ('p3_transplant_result_swapped', 3, "return { result: { plant: q.id, from: from.id, to: to.id }, record: { plant: q.id, from: from.id, to: to.id } };", "return { result: { plant: q.id, from: to.id, to: from.id }, record: { plant: q.id, from: from.id, to: to.id } };"),
 ('p3_transplant_log_no_record', 3, "record: { plant: q.id, from: from.id, to: to.id } };", "record: {} };"),
 ('p3_transplant_fingerprint_no_dest', 3, "args: { plant: a.plant, to: a.to, witness: a.witness } }, (d) => {", "args: { plant: a.plant, witness: a.witness } }, (d) => {"),
 ('p3_transplant_type_wrong', 3, "return g.transact({ type: 'transplant', op: a.op,", "return g.transact({ type: 'move', op: a.op,"),
]


def run(cwd, tests):
    for t in tests:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True, timeout=600)
        out = (p.stdout + p.stderr)
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''


def check_one(item, src, target, basedir, tests, workdir_files):
    name, part, old, new = item
    if src.count(old) != 1:
        return name, 'BAD', 'BAD MUTATION TEXT (found %d times)' % src.count(old)
    d = tempfile.mkdtemp(prefix='mut_')
    try:
        shutil.copytree(os.path.join(basedir, 'tests'), os.path.join(d, 'tests'))
        for f in workdir_files:
            shutil.copy(os.path.join(basedir, f), d)
        open(os.path.join(d, target), 'w').write(src.replace(old, new, 1))
        try:
            t, code, fl, last = run(d, tests)
        except subprocess.TimeoutExpired:
            return name, 'SURVIVED', 'tests hung'
        if code != 0 and fl:
            return name, 'CAUGHT', fl[:95]
        return name, 'SURVIVED', 'exit=%s, no plain FAIL line %s' % (code, last[:60])
    finally:
        shutil.rmtree(d, ignore_errors=True)


def main(mutants=None, target='grow.js', tests=None, workdir_files=None, srcdir=None, label=''):
    mutants = M if mutants is None else mutants
    tests = tests or TESTS
    workdir_files = workdir_files or ['grow.js', 'package.json']
    srcdir = srcdir or HERE
    src = open(os.path.join(srcdir, target)).read()
    t, code, fl, _ = run(srcdir, tests)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); return 2
    print('good version: all tests pass')
    with ThreadPoolExecutor(max_workers=6) as ex:
        res = list(ex.map(lambda it: check_one(it, src, target, srcdir, tests, workdir_files), mutants))
    caught = 0
    for name, st, msg in res:
        print('%-42s %-8s %s' % (name, st, msg))
        if st == 'CAUGHT': caught += 1
    print('MUTANTS CAUGHT %d of %d%s' % (caught, len(mutants), label))
    return 0 if caught == len(mutants) else 1


if __name__ == '__main__':
    sys.exit(main())
